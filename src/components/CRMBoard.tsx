import { tt, ttLocale } from "@/lib/tt";
import { useState, useEffect, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, MoreVertical, Trash2, Mail, Phone, CheckSquare, Edit, Download, Loader2, ScanLine } from "lucide-react";
import BusinessCardScannerDialog from "./BusinessCardScannerDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import "@/components/build/build.css";

interface Task {
  id: string;
  text: string;
  completed: boolean;
}

interface CRMCard {
  id: string;
  stage_id: string;
  title: string;
  description: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  deal_value: number | null;
  priority: string;
  due_date: string | null;
  tags: string[] | null;
  status: string;
  tasks: Task[];
  notes: string | null;
}

interface CRMStage {
  id: string;
  name: string;
  color: string;
  position: number;
  cards: CRMCard[];
}

export default function CRMBoard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [stages, setStages] = useState<CRMStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [isCardDialogOpen, setIsCardDialogOpen] = useState(false);
  const [selectedStageId, setSelectedStageId] = useState<string>("");
  const [draggedCard, setDraggedCard] = useState<CRMCard | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<CRMCard | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [syncingInvestors, setSyncingInvestors] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  const syncInvestorsToCRM = async () => {
    if (!user || !pipelineId || stages.length === 0) return;
    setSyncingInvestors(true);
    try {
      const leadsStage = stages.find(s => s.name.toLowerCase() === "leads") || stages[0];

      const { data: investors, error: invErr } = await supabase
        .from("directory_investors")
        .select("*")
        .order("name", { ascending: true });
      if (invErr) throw invErr;
      if (!investors || investors.length === 0) {
        toast({ title: tt("No investors found"), description: tt("Directory is empty.") });
        return;
      }

      const { data: existing } = await supabase
        .from("crm_cards")
        .select("title")
        .eq("user_id", user.id);
      const existingTitles = new Set((existing || []).map((c: any) => (c.title || "").toLowerCase()));

      const rows = investors
        .filter((inv: any) => !existingTitles.has((inv.name || "").toLowerCase()))
        .map((inv: any, idx: number) => ({
          stage_id: leadsStage.id,
          user_id: user.id,
          title: inv.name,
          company_name: inv.name,
          description: [inv.investment_strategy, inv.fund_style].filter(Boolean).join(" · ") || null,
          contact_name: inv.manager || inv.ir_name || null,
          contact_email: inv.ir_email || null,
          contact_phone: inv.ir_phone || null,
          deal_value: inv.average_investment || null,
          priority: inv.accepting_investments ? "high" : "medium",
          tags: [inv.city, inv.state, inv.source].filter(Boolean),
          status: "active",
          tasks: [],
          position: idx,
        }));

      if (rows.length === 0) {
        toast({ title: tt("Already synced"), description: tt("All investors are already in your CRM.") });
        return;
      }

      const { error: insErr } = await supabase.from("crm_cards").insert(rows);
      if (insErr) throw insErr;

      await loadStages(pipelineId);
      toast({
        title: tt("Investors synced"),
        description: tt("{0} investor{1} added to \"{2}\".", rows.length, String(rows.length === 1 ? "" : "s"), String(leadsStage.name)),
      });
    } catch (err: any) {
      console.error("Sync investors error:", err);
      toast({ title: tt("Sync failed"), description: err.message, variant: "destructive" });
    } finally {
      setSyncingInvestors(false);
    }
  };

  // New card form state
  const [newCard, setNewCard] = useState({
    title: "",
    description: "",
    company_name: "",
    contact_name: "",
    contact_email: "",
    contact_phone: "",
    deal_value: "",
    priority: "medium",
    due_date: "",
    status: "active",
    tasks: [] as Task[],
    notes: "",
  });

  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    if (user) {
      initializePipeline();
    }
  }, [user]);

  const initializePipeline = async () => {
    try {
      const { data: pipelines, error: pipelineError } = await supabase
        .from("crm_pipelines")
        .select("*")
        .eq("user_id", user!.id)
        .limit(1);

      if (pipelineError) throw pipelineError;

      let currentPipelineId: string;

      if (pipelines && pipelines.length > 0) {
        currentPipelineId = pipelines[0].id;
      } else {
        const { data: newPipeline, error: createError } = await supabase
          .from("crm_pipelines")
          .insert({
            user_id: user!.id,
            name: "Sales Pipeline",
            description: "Default sales pipeline",
          })
          .select()
          .single();

        if (createError) throw createError;
        currentPipelineId = newPipeline.id;

        const defaultStages = [
          { name: "Leads", color: "blue", position: 0 },
          { name: "Contacted", color: "purple", position: 1 },
          { name: "Meeting", color: "yellow", position: 2 },
          { name: "Proposal", color: "orange", position: 3 },
          { name: "Closed", color: "green", position: 4 },
        ];

        await supabase.from("crm_stages").insert(
          defaultStages.map((stage) => ({
            ...stage,
            pipeline_id: currentPipelineId,
          }))
        );
      }

      setPipelineId(currentPipelineId);
      await loadStages(currentPipelineId);
    } catch (error: any) {
      console.error("Error initializing pipeline:", error);
      toast({
        title: tt("Error"),
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadStages = async (pId: string) => {
    try {
      const { data: stagesData, error: stagesError } = await supabase
        .from("crm_stages")
        .select("*")
        .eq("pipeline_id", pId)
        .order("position");

      if (stagesError) throw stagesError;

      const { data: cardsData, error: cardsError } = await supabase
        .from("crm_cards")
        .select("*")
        .in(
          "stage_id",
          stagesData.map((s) => s.id)
        )
        .order("position");

      if (cardsError) throw cardsError;

      const stagesWithCards = stagesData.map((stage) => ({
        ...stage,
        cards: cardsData.filter((card) => card.stage_id === stage.id).map(card => ({
          ...card,
          status: (card as any).status || "active",
          tasks: (card as any).tasks || [],
          notes: (card as any).notes || null
        })),
      }));

      setStages(stagesWithCards);
    } catch (error: any) {
      console.error("Error loading stages:", error);
      toast({
        title: tt("Error"),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const createCard = async () => {
    if (!newCard.title.trim() || !selectedStageId) {
      toast({
        title: tt("Error"),
        description: tt("Please fill in the card title and select a stage"),
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase.from("crm_cards").insert({
        stage_id: selectedStageId,
        user_id: user!.id,
        title: newCard.title,
        description: newCard.description || null,
        company_name: newCard.company_name || null,
        contact_name: newCard.contact_name || null,
        contact_email: newCard.contact_email || null,
        contact_phone: newCard.contact_phone || null,
        deal_value: newCard.deal_value ? parseInt(newCard.deal_value) : null,
        priority: newCard.priority,
        due_date: newCard.due_date || null,
        status: newCard.status,
        tasks: newCard.tasks as any,
        notes: newCard.notes || null,
      } as any);

      if (error) throw error;

      toast({
        title: tt("Success"),
        description: tt("Card created successfully"),
      });

      setNewCard({
        title: "",
        description: "",
        company_name: "",
        contact_name: "",
        contact_email: "",
        contact_phone: "",
        deal_value: "",
        priority: "medium",
        due_date: "",
        status: "active",
        tasks: [],
        notes: "",
      });
      setIsCardDialogOpen(false);
      await loadStages(pipelineId!);
    } catch (error: any) {
      console.error("Error creating card:", error);
      toast({
        title: tt("Error"),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const updateCard = async () => {
    if (!editingCard) return;

    try {
      const { error } = await supabase
        .from("crm_cards")
        .update({
          title: editingCard.title,
          description: editingCard.description,
          company_name: (editingCard as any).company_name,
          contact_name: editingCard.contact_name,
          contact_email: editingCard.contact_email,
          contact_phone: editingCard.contact_phone,
          deal_value: editingCard.deal_value,
          priority: editingCard.priority,
          due_date: editingCard.due_date,
          status: editingCard.status,
          tasks: editingCard.tasks as any,
          notes: editingCard.notes,
        } as any)
        .eq("id", editingCard.id);

      if (error) throw error;

      toast({
        title: tt("Success"),
        description: tt("Card updated successfully"),
      });

      setIsEditDialogOpen(false);
      setEditingCard(null);
      await loadStages(pipelineId!);
    } catch (error: any) {
      console.error("Error updating card:", error);
      toast({
        title: tt("Error"),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const deleteCard = async (cardId: string) => {
    try {
      const { error } = await supabase.from("crm_cards").delete().eq("id", cardId);

      if (error) throw error;

      toast({
        title: tt("Success"),
        description: tt("Card deleted successfully"),
      });

      await loadStages(pipelineId!);
    } catch (error: any) {
      console.error("Error deleting card:", error);
      toast({
        title: tt("Error"),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDragStart = (card: CRMCard) => {
    setDraggedCard(card);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (stageId: string) => {
    if (!draggedCard || draggedCard.stage_id === stageId) {
      setDraggedCard(null);
      return;
    }

    try {
      const { error } = await supabase
        .from("crm_cards")
        .update({ stage_id: stageId })
        .eq("id", draggedCard.id);

      if (error) throw error;

      await loadStages(pipelineId!);
      setDraggedCard(null);
    } catch (error: any) {
      console.error("Error moving card:", error);
      toast({
        title: tt("Error"),
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "destructive";
      case "medium":
        return "default";
      case "low":
        return "secondary";
      default:
        return "default";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "default";
      case "won":
        return "default";
      case "lost":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const addTaskToNewCard = () => {
    if (!newTask.trim()) return;
    setNewCard({
      ...newCard,
      tasks: [...newCard.tasks, { id: crypto.randomUUID(), text: newTask, completed: false }],
    });
    setNewTask("");
  };

  const toggleTaskInNewCard = (taskId: string) => {
    setNewCard({
      ...newCard,
      tasks: newCard.tasks.map(task =>
        task.id === taskId ? { ...task, completed: !task.completed } : task
      ),
    });
  };

  const removeTaskFromNewCard = (taskId: string) => {
    setNewCard({
      ...newCard,
      tasks: newCard.tasks.filter(task => task.id !== taskId),
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // ── Pipeline-wide insights ──────────────────────────────────────────
  const allCards = stages.flatMap(s => s.cards);
  const totalValue = allCards.reduce((sum, c) => sum + (c.deal_value || 0), 0);
  const activeDeals = allCards.filter(c => c.status === 'active').length;
  const wonDeals = allCards.filter(c => c.status === 'won').length;
  const lostDeals = allCards.filter(c => c.status === 'lost').length;
  const closedDeals = wonDeals + lostDeals;
  const winRate = closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 100) : 0;
  const avgDeal = activeDeals > 0
    ? Math.round(allCards.filter(c => c.status === 'active').reduce((s, c) => s + (c.deal_value || 0), 0) / activeDeals)
    : 0;

  const fmtMoney = (n: number) =>
    n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(1)}k` : `$${n}`;

  const initials = (s: string | null) =>
    (s || '?')
      .split(' ')
      .map(p => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();

  const dueMeta = (dateStr: string | null) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    const diff = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return { label: tt("{0} days late", Math.abs(diff)), tone: 'text-destructive' };
    if (diff === 0) return { label: 'Today', tone: 'bld-accent' };
    if (diff <= 7) return { label: tt("{0} days left", diff), tone: 'bld-accent' };
    return { label: d.toLocaleDateString(ttLocale(), { month: 'short', day: 'numeric' }), tone: 'text-muted-foreground' };
  };

  return (
    <div className="space-y-6">
      <BusinessCardScannerDialog
        open={isScannerOpen}
        onOpenChange={setIsScannerOpen}
        onSaved={() => pipelineId && loadStages(pipelineId)}
      />
      {/* What the pipeline is worth, and the actions */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
          <CRMKpi label={tt("Pipeline value")} value={fmtMoney(totalValue)} />
          <CRMKpi label={tt("Active deals")} value={activeDeals} />
          <CRMKpi label={tt("Win rate")} value={`${winRate}%`} />
          <CRMKpi label={tt("Average deal")} value={fmtMoney(avgDeal)} />
        </dl>
        <Dialog open={isCardDialogOpen} onOpenChange={setIsCardDialogOpen}>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() => setIsScannerOpen(true)}
            >
              <ScanLine className="h-4 w-4 mr-2" />
              {tt("Scan card")}
            </Button>
            <Button
              variant="outline"
              onClick={syncInvestorsToCRM}
              disabled={syncingInvestors || !pipelineId}
            >
              {syncingInvestors ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              {tt("Sync Investors")}
            </Button>
            <DialogTrigger asChild>
              <Button onClick={() => setSelectedStageId(stages[0]?.id || "")}>
                <Plus className="h-4 w-4 mr-2" />
                {tt("Add Client")}
              </Button>
            </DialogTrigger>
          </div>

          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{tt("Add New Client")}</DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="basic">{tt("Basic Info")}</TabsTrigger>
                <TabsTrigger value="tasks">{tt("Tasks")}</TabsTrigger>
                <TabsTrigger value="notes">{tt("Notes")}</TabsTrigger>
              </TabsList>
              
              <TabsContent value="basic" className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Stage")}</label>
                  <Select value={selectedStageId} onValueChange={setSelectedStageId}>
                    <SelectTrigger>
                      <SelectValue placeholder={tt("Select stage")} />
                    </SelectTrigger>
                    <SelectContent>
                      {stages.map((stage) => (
                        <SelectItem key={stage.id} value={stage.id}>
                          {stage.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Title *")}</label>
                  <Input
                    placeholder={tt("e.g., Acme Corp Deal")}
                    value={newCard.title}
                    onChange={(e) => setNewCard({ ...newCard, title: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Description")}</label>
                  <Textarea
                    placeholder={tt("Add details about this client...")}
                    value={newCard.description}
                    onChange={(e) => setNewCard({ ...newCard, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Company Name")}</label>
                  <Input
                    placeholder={tt("e.g., Acme Corporation")}
                    value={newCard.company_name}
                    onChange={(e) => setNewCard({ ...newCard, company_name: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Contact Name")}</label>
                    <Input
                      placeholder={tt("John Doe")}
                      value={newCard.contact_name}
                      onChange={(e) => setNewCard({ ...newCard, contact_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Priority")}</label>
                    <Select value={newCard.priority} onValueChange={(value) => setNewCard({ ...newCard, priority: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">{tt("Low")}</SelectItem>
                        <SelectItem value="medium">{tt("Medium")}</SelectItem>
                        <SelectItem value="high">{tt("High")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Email")}</label>
                    <Input
                      type="email"
                      placeholder={tt("john@example.com")}
                      value={newCard.contact_email}
                      onChange={(e) => setNewCard({ ...newCard, contact_email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Phone")}</label>
                    <Input
                      placeholder="+1 (555) 000-0000"
                      value={newCard.contact_phone}
                      onChange={(e) => setNewCard({ ...newCard, contact_phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Deal Value ($)")}</label>
                    <Input
                      type="number"
                      placeholder="50000"
                      value={newCard.deal_value}
                      onChange={(e) => setNewCard({ ...newCard, deal_value: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Due Date")}</label>
                    <Input
                      type="date"
                      value={newCard.due_date}
                      onChange={(e) => setNewCard({ ...newCard, due_date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Status")}</label>
                    <Select value={newCard.status} onValueChange={(value) => setNewCard({ ...newCard, status: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">{tt("Active")}</SelectItem>
                        <SelectItem value="won">{tt("Won")}</SelectItem>
                        <SelectItem value="lost">{tt("Lost")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="tasks" className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Task List")}</label>
                  <div className="flex gap-2">
                    <Input
                      placeholder={tt("Add a task...")}
                      value={newTask}
                      onChange={(e) => setNewTask(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && addTaskToNewCard()}
                    />
                    <Button onClick={addTaskToNewCard} type="button">{tt("Add")}</Button>
                  </div>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {newCard.tasks.map((task) => (
                    <div key={task.id} className="flex items-center gap-2 p-2 border rounded">
                      <Checkbox
                        checked={task.completed}
                        onCheckedChange={() => toggleTaskInNewCard(task.id)}
                      />
                      <span className={task.completed ? "line-through text-muted-foreground flex-1" : "flex-1"}>
                        {task.text}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeTaskFromNewCard(task.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </TabsContent>
              
              <TabsContent value="notes" className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Notes")}</label>
                  <Textarea
                    placeholder={tt("Add internal notes about this client...")}
                    value={newCard.notes}
                    onChange={(e) => setNewCard({ ...newCard, notes: e.target.value })}
                    rows={10}
                  />
                </div>
              </TabsContent>
            </Tabs>
            <Button onClick={createCard} className="w-full mt-4">
              {tt("Create Client Card")}
            </Button>
          </DialogContent>
        </Dialog>
      </div>

      <div className="crm-stages">
        {stages.map((stage, index) => {
          const stageValue = stage.cards.reduce((sum, c) => sum + (c.deal_value || 0), 0);
          const isOver = dragOverStageId === stage.id && draggedCard && draggedCard.stage_id !== stage.id;

          return (
            <section
              key={stage.id}
              aria-label={stage.name}
              onDragOver={(e) => { handleDragOver(e); setDragOverStageId(stage.id); }}
              onDragLeave={() => setDragOverStageId(prev => prev === stage.id ? null : prev)}
              onDrop={() => { handleDrop(stage.id); setDragOverStageId(null); }}
              className={cn('crm-stage', isOver && 'crm-over')}
              // The further a deal gets, the brighter its stage.
              style={{ '--lit': 0.25 + (0.75 * (index + 1)) / stages.length } as CSSProperties}
            >
              <div className="flex items-baseline justify-between gap-2 pb-3">
                <h3 className="truncate text-sm font-semibold">{tt(stage.name)}</h3>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {stageValue > 0 && <span className="me-2">{fmtMoney(stageValue)}</span>}{stage.cards.length}
                </span>
              </div>

              <div className="max-h-[58vh] space-y-2 overflow-y-auto">
                {stage.cards.map(card => {
                  const taskTotal = card.tasks?.length || 0;
                  const taskDone = card.tasks?.filter(t => t.completed).length || 0;
                  const due = dueMeta(card.due_date);
                  const companyName = (card as any).company_name as string | undefined;
                  const who = companyName || card.contact_name;

                  return (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={() => handleDragStart(card)}
                      onDragEnd={() => { setDraggedCard(null); setDragOverStageId(null); }}
                      onClick={() => { setEditingCard(card); setIsEditDialogOpen(true); }}
                      className={cn(
                        'crm-card group',
                        draggedCard?.id === card.id && 'opacity-40',
                        card.status === 'lost' && 'opacity-60',
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <span aria-hidden="true" className="bld-glyph !h-8 !w-8 !text-[0.6875rem]">{initials(card.contact_name || companyName || card.title)}</span>
                        <div className="min-w-0 flex-1">
                          <h4 className="line-clamp-2 text-sm font-semibold leading-snug">{card.title}</h4>
                          {who && <p className="bld-note truncate">{who}</p>}
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" className="bld-icon bld-sm border-0" aria-label={tt("Actions for {0}", String(card.title))}>
                                <MoreVertical className="h-3.5 w-3.5" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => { setEditingCard(card); setIsEditDialogOpen(true); }}>
                                <Edit className="h-4 w-4 mr-2" /> {tt("Edit")}
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive" onClick={() => deleteCard(card.id)}>
                                <Trash2 className="h-4 w-4 mr-2" /> {tt("Delete")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
                        {!!card.deal_value && <span className="text-sm font-semibold text-foreground">{fmtMoney(card.deal_value)}</span>}
                        {due && <span className={due.tone}>{tt(due.label)}</span>}
                        {taskTotal > 0 && (
                          <span className="inline-flex items-center gap-1"><CheckSquare className="h-3 w-3" /> {taskDone}/{taskTotal}</span>
                        )}
                        {card.contact_email && <span title={card.contact_email}><Mail className="h-3 w-3" /></span>}
                        {card.contact_phone && <span title={card.contact_phone}><Phone className="h-3 w-3" /></span>}
                        {card.status === 'won' && <span className="bld-accent font-semibold">{tt("Won")}</span>}
                        {card.status === 'lost' && <span className="font-semibold">{tt("Lost")}</span>}
                        {card.priority === 'high' && card.status === 'active' && <span className="bld-accent font-semibold">{tt("High priority")}</span>}
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => { setSelectedStageId(stage.id); setIsCardDialogOpen(true); }}
                  className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-xs text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" /> {tt("Add client")}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Edit Card Dialog */}
      {editingCard && (
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{tt("Edit Client")}</DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="basic">{tt("Basic Info")}</TabsTrigger>
                <TabsTrigger value="tasks">{tt("Tasks")}</TabsTrigger>
                <TabsTrigger value="notes">{tt("Notes")}</TabsTrigger>
              </TabsList>
              
              <TabsContent value="basic" className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Title *")}</label>
                  <Input
                    value={editingCard.title}
                    onChange={(e) => setEditingCard({ ...editingCard, title: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Description")}</label>
                  <Textarea
                    value={editingCard.description || ""}
                    onChange={(e) => setEditingCard({ ...editingCard, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Company Name")}</label>
                  <Input
                    placeholder={tt("e.g., Acme Corporation")}
                    value={(editingCard as any).company_name || ""}
                    onChange={(e) => setEditingCard({ ...editingCard, company_name: e.target.value } as any)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Contact Name")}</label>
                    <Input
                      value={editingCard.contact_name || ""}
                      onChange={(e) => setEditingCard({ ...editingCard, contact_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Priority")}</label>
                    <Select value={editingCard.priority} onValueChange={(value) => setEditingCard({ ...editingCard, priority: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">{tt("Low")}</SelectItem>
                        <SelectItem value="medium">{tt("Medium")}</SelectItem>
                        <SelectItem value="high">{tt("High")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Email")}</label>
                    <Input
                      type="email"
                      value={editingCard.contact_email || ""}
                      onChange={(e) => setEditingCard({ ...editingCard, contact_email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Phone")}</label>
                    <Input
                      value={editingCard.contact_phone || ""}
                      onChange={(e) => setEditingCard({ ...editingCard, contact_phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Deal Value ($)")}</label>
                    <Input
                      type="number"
                      value={editingCard.deal_value || ""}
                      onChange={(e) => setEditingCard({ ...editingCard, deal_value: parseInt(e.target.value) || null })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Due Date")}</label>
                    <Input
                      type="date"
                      value={editingCard.due_date || ""}
                      onChange={(e) => setEditingCard({ ...editingCard, due_date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{tt("Status")}</label>
                    <Select value={editingCard.status} onValueChange={(value) => setEditingCard({ ...editingCard, status: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">{tt("Active")}</SelectItem>
                        <SelectItem value="won">{tt("Won")}</SelectItem>
                        <SelectItem value="lost">{tt("Lost")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="tasks" className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Task List")}</label>
                  <div className="flex gap-2">
                    <Input
                      placeholder={tt("Add a task...")}
                      value={newTask}
                      onChange={(e) => setNewTask(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter' && newTask.trim()) {
                          setEditingCard({
                            ...editingCard,
                            tasks: [...editingCard.tasks, { id: crypto.randomUUID(), text: newTask, completed: false }]
                          });
                          setNewTask("");
                        }
                      }}
                    />
                    <Button
                      onClick={() => {
                        if (newTask.trim()) {
                          setEditingCard({
                            ...editingCard,
                            tasks: [...editingCard.tasks, { id: crypto.randomUUID(), text: newTask, completed: false }]
                          });
                          setNewTask("");
                        }
                      }}
                      type="button"
                    >
                      {tt("Add")}
                    </Button>
                  </div>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {editingCard.tasks.map((task) => (
                    <div key={task.id} className="flex items-center gap-2 p-2 border rounded">
                      <Checkbox
                        checked={task.completed}
                        onCheckedChange={() =>
                          setEditingCard({
                            ...editingCard,
                            tasks: editingCard.tasks.map(t =>
                              t.id === task.id ? { ...t, completed: !t.completed } : t
                            )
                          })
                        }
                      />
                      <span className={task.completed ? "line-through text-muted-foreground flex-1" : "flex-1"}>
                        {task.text}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setEditingCard({
                            ...editingCard,
                            tasks: editingCard.tasks.filter(t => t.id !== task.id)
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </TabsContent>
              
              <TabsContent value="notes" className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{tt("Notes")}</label>
                  <Textarea
                    placeholder={tt("Add internal notes about this client...")}
                    value={editingCard.notes || ""}
                    onChange={(e) => setEditingCard({ ...editingCard, notes: e.target.value })}
                    rows={10}
                  />
                </div>
              </TabsContent>
            </Tabs>
            <Button onClick={updateCard} className="w-full mt-4">
              {tt("Update Client Card")}
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function CRMKpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="bld-note">{label}</dt>
      <dd className="bld-h mt-0.5 text-2xl tabular-nums">{value}</dd>
    </div>
  );
}
