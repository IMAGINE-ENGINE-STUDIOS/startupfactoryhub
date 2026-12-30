import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import VoiceMicButton from "@/components/voice/VoiceMicButton";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Network,
  BarChart3,
  AlertTriangle,
  FileText,
  Building2,
  Sparkles,
  Cpu,
  Zap,
  Globe,
  Activity,
  ArrowUp,
  Check,
  SkipForward,
  RotateCcw,
  MessageSquare,
  StickyNote,
  History,
} from "lucide-react";
import BayesForgeSummary from "./BayesForgeSummary";
import BayesForgeNetworkGraph from "./BayesForgeNetworkGraph";
import BayesForgeSimulation from "./BayesForgeSimulation";
import BayesForgeRiskPanel from "./BayesForgeRiskPanel";
import BayesForgeReport from "./BayesForgeReport";
import FlowInvestigatePanel from "./FlowInvestigatePanel";
import FlowNotesPanel from "./FlowNotesPanel";
import FlowHistoryPanel from "./FlowHistoryPanel";
import FlowRoadmap from "./FlowRoadmap";
import TypewriterText from "./TypewriterText";

import { useFlowSession } from "@/hooks/useFlowSession";
import type { BayesForgeState } from "@/hooks/useBayesForgeState";
import { cn } from "@/lib/utils";
import { useFlowText } from "./flowText";

interface Props {
  state: BayesForgeState;
  sourceSelector?: React.ReactNode;
}

export default function BayesForgeEngine({ state, sourceSelector }: Props) {
  const { f: tx } = useFlowText();
  const {
    idea, setIdea, domain, setDomain, region, setRegion,
    constraints, setConstraints, isLoading, result, activeTab, setActiveTab,
    companyContext, includeCompanyData, setIncludeCompanyData,
    fieldsAutoFilled, runAnalysis, restoreResult, clearResult,
  } = state;

  // ===== Conversational queue state =====
  type StepKey = "idea" | "domain" | "region" | "constraints";
  const STEPS: { key: StepKey; label: string; placeholder: string; required?: boolean; accent: "violet" | "cyan" | "emerald" | "amber" }[] = [
    { key: "idea", label: "What's your startup idea?", placeholder: "Describe your startup idea in one sentence…", required: true, accent: "violet" },
    { key: "domain", label: "Which market domain?", placeholder: "e.g., FinTech, HealthTech, CleanEnergy", accent: "cyan" },
    { key: "region", label: "Geographic region?", placeholder: "e.g., North America, Sub-Saharan Africa", accent: "emerald" },
    { key: "constraints", label: "Any constraints or risks?", placeholder: "Regulatory limits, budget cap, technical constraints…", accent: "amber" },
  ];

  const valueFor = (k: StepKey) =>
    k === "idea" ? idea : k === "domain" ? domain : k === "region" ? region : constraints;
  const setValueFor = (k: StepKey, v: string) => {
    if (k === "idea") setIdea(v);
    else if (k === "domain") setDomain(v);
    else if (k === "region") setRegion(v);
    else setConstraints(v);
  };

  const initialStepIndex = (() => {
    if (!idea.trim()) return 0;
    if (!domain.trim()) return 1;
    if (!region.trim()) return 2;
    if (!constraints.trim()) return 3;
    return 4;
  })();

  const [stepIndex, setStepIndex] = useState<number>(initialStepIndex);
  const [draft, setDraft] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  const isReady = stepIndex >= STEPS.length;
  const currentStep = !isReady ? STEPS[stepIndex] : null;

  useEffect(() => {
    if (!isReady) {
      inputRef.current?.focus();
      setDraft(valueFor(STEPS[stepIndex].key));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  const submitStep = () => {
    if (!currentStep) return;
    const trimmed = draft.trim();
    if (currentStep.required && !trimmed) return;
    setValueFor(currentStep.key, trimmed);
    setDraft("");
    setStepIndex((i) => i + 1);
  };

  const skipStep = () => {
    if (!currentStep || currentStep.required) return;
    setValueFor(currentStep.key, "");
    setDraft("");
    setStepIndex((i) => i + 1);
  };

  const editStep = (i: number) => {
    setStepIndex(i);
  };

  const resetQueue = () => {
    clearResult();
    setIdea(""); setDomain(""); setRegion(""); setConstraints("");
    setDraft(""); setStepIndex(0);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitStep();
    }
  };

  const accentMap: Record<string, { ring: string; border: string; dot: string; glow: string; text: string; bg: string }> = {
    violet: { ring: "focus-visible:ring-emerald-400/60", border: "border-emerald-400/40", dot: "bg-emerald-400", glow: "shadow-[0_0_28px_-6px_hsl(160_84%_55%)]", text: "text-emerald-300", bg: "from-emerald-500/10" },
    cyan: { ring: "focus-visible:ring-teal-400/60", border: "border-teal-400/40", dot: "bg-teal-400", glow: "shadow-[0_0_28px_-6px_hsl(166_80%_55%)]", text: "text-teal-300", bg: "from-teal-500/10" },
    emerald: { ring: "focus-visible:ring-emerald-400/60", border: "border-emerald-400/40", dot: "bg-emerald-400", glow: "shadow-[0_0_28px_-6px_hsl(150_80%_50%)]", text: "text-emerald-300", bg: "from-emerald-500/10" },
    amber: { ring: "focus-visible:ring-amber-400/60", border: "border-amber-400/40", dot: "bg-amber-400", glow: "shadow-[0_0_28px_-6px_hsl(40_90%_55%)]", text: "text-amber-300", bg: "from-amber-500/10" },
  };

  const accent = currentStep ? accentMap[currentStep.accent] : accentMap.violet;

  // Persistent investigation session (Q&A, notes, history)
  const flowApi = useFlowSession({ result, idea, domain, region, constraints });

  return (
    <div className="relative" data-tour="flow-engine">
      {/* Single full-width Results / Console panel */}
      <div className="w-full animate-fade-in">
        <div className="relative rounded-xl border border-border bg-card overflow-hidden h-full min-h-[560px]">
          {/* HUD top bar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-background/40">
            <div className="flex items-center gap-2">
              <div className="relative shrink-0">
                <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-400 blur opacity-60" />
                <div className="relative h-7 w-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-400 flex items-center justify-center">
                  <Cpu className="h-3.5 w-3.5 text-white" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {!isReady && !isLoading && (
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {tx("Step {n} of {total}", { n: stepIndex + 1, total: STEPS.length })}
                </span>
              )}
              {isReady && !result && (
                <span className="text-[10px] font-mono uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
                  {tx("Step {n} of {total}", { n: STEPS.length, total: STEPS.length })}
                </span>
              )}
              {result && (
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {tx("Analysis ready")}
                </span>
              )}
              {sourceSelector}
            </div>
          </div>

          <div className="p-4 sm:p-6 overflow-auto">
            {/* ========== EMPTY STATE: Command-prompt chat layout ========== */}
            {!result && !isLoading && (
              <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-0 animate-fade-in min-h-[520px] -m-4 sm:-m-6">
                {/* LEFT: Investigation history sidebar (chat-app style) */}
                <aside className="border-b md:border-b-0 md:border-r border-white/10 bg-background/40 backdrop-blur p-3 overflow-auto max-h-[40vh] md:max-h-none">
                  <FlowHistoryPanel
                    api={flowApi}
                    onOpen={async (id) => {
                      const session = await flowApi.loadSession(id);
                      if (!session) return;
                      restoreResult({
                        idea: session.idea,
                        domain: session.domain,
                        region: session.region,
                        constraints: session.constraints,
                        result: session.result,
                        activeTab: "model",
                      });
                      setActiveTab("model");
                    }}
                  />
                </aside>

                {/* RIGHT: Full end-to-end command-prompt chat */}
                <section className="flex flex-col h-full min-h-[520px]">
                  {/* Conversation transcript (answered steps) */}
                  <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-3 font-mono">


                    {STEPS.map((s, i) => {
                      if (i >= stepIndex) return null;
                      const v = valueFor(s.key);
                      const a = accentMap[s.accent];
                      const answerText = v || tx("(skipped)");
                      return (
                        <div key={s.key} className="space-y-1 animate-fade-in">
                          <div className="flex items-baseline gap-2 text-xs">
                            <span className={cn("font-bold", a.text)}>flow:~$</span>
                            <TypewriterText
                              text={tx(s.label)}
                              speed={12}
                              showCursor={false}
                              className="text-muted-foreground"
                            />
                            <button
                              onClick={() => editStep(i)}
                              className="ml-auto text-[10px] text-muted-foreground/60 hover:text-foreground underline-offset-2 hover:underline"
                            >
                              {tx("edit")}
                            </button>
                          </div>
                          <div className="flex items-baseline gap-2 text-sm pl-4">
                            <span className="text-emerald-400">{">"}</span>
                            <TypewriterText
                              text={answerText}
                              speed={18}
                              startDelay={tx(s.label).length * 12 + 80}
                              cursorClassName={cn("bg-emerald-400/80")}
                              className={cn(
                                "text-foreground",
                                !v && "italic text-muted-foreground/50"
                              )}
                            />
                          </div>
                        </div>
                      );
                    })}

                    {/* Ready-to-launch state inline */}
                    {isReady && (
                      <div className="mt-4 rounded-lg border border-emerald-400/40 bg-emerald-500/5 p-4 space-y-3 animate-fade-in">
                        <div className="flex items-center gap-2 text-xs">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                          <span className="font-mono uppercase tracking-wider text-emerald-200">
                            {tx("Everything answered. Ready to analyze")}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={resetQueue}
                            className="ml-auto h-6 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
                          >
                            <RotateCcw className="h-3 w-3" /> {tx("Reset")}
                          </Button>
                        </div>

                        {companyContext && (
                          <label className="flex items-start gap-2 p-2.5 rounded border border-emerald-400/20 bg-background/40 cursor-pointer text-xs">
                            <input
                              type="checkbox"
                              checked={includeCompanyData}
                              onChange={(e) => setIncludeCompanyData(e.target.checked)}
                              className="mt-0.5 h-3.5 w-3.5 accent-emerald-500"
                            />
                            <span className="leading-relaxed flex-1 font-sans">
                              <span className="flex items-center gap-1.5 font-semibold mb-0.5">
                                <Building2 className="h-3 w-3 text-emerald-400" />
                                {tx("Include {name}'s profile", { name: companyContext.name })}
                              </span>
                              <span className="text-muted-foreground text-[11px]">
                                {tx("Enrich with funding history & market data")}
                              </span>
                            </span>
                          </label>
                        )}

                        <Button
                          onClick={runAnalysis}
                          disabled={isLoading || !idea.trim()}
                          className="w-full h-11 text-sm font-semibold bg-primary text-primary-foreground hover:bg-foreground hover:text-background shadow-lg shadow-emerald-500/30 border-0"
                        >
                          <Activity className="mr-2 h-4 w-4" />
                          {tx("Run Flow Analysis")}
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Bottom: end-to-end command prompt input (full width, nothing below it) */}
                  {!isReady && currentStep && (
                    <div className={cn(
                      "border-t bg-background/60 backdrop-blur px-4 sm:px-6 py-4",
                      accent.border
                    )}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={cn("h-1.5 w-1.5 rounded-full animate-pulse", accent.dot)} />
                        <span className={cn("text-[10px] font-mono uppercase tracking-[0.2em]", accent.text)}>
                          {tx(currentStep.label)}
                        </span>
                        {currentStep.required ? (
                          <span className="text-[10px] font-mono text-rose-300/80">{tx("required")}</span>
                        ) : (
                          <span className="text-[10px] font-mono text-muted-foreground/60">{tx("optional")}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 w-full font-mono">
                        <span className={cn("text-sm font-bold shrink-0", accent.text)}>flow:~$</span>
                        <Input
                          ref={inputRef}
                          placeholder={tx(currentStep.placeholder)}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={onKeyDown}
                          autoFocus
                          className={cn(
                            "flex-1 h-11 text-sm bg-transparent border-0 border-b border-white/10 rounded-none px-0 focus-visible:ring-0 focus-visible:border-emerald-400/60",
                            accent.ring
                          )}
                        />
                        <VoiceMicButton onText={(t) => setDraft((cur) => (cur.trim() ? `${cur.trim()} ${t}` : t))} className="h-9 w-9 shrink-0" />
                        {!currentStep.required && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={skipStep}
                            className="h-9 shrink-0 text-[11px] text-muted-foreground hover:text-foreground gap-1"
                            title="Skip"
                          >
                            <SkipForward className="h-3.5 w-3.5" /> {tx("skip")}
                          </Button>
                        )}
                        <Button
                          type="button"
                          onClick={submitStep}
                          disabled={currentStep.required && !draft.trim()}
                          className="h-9 px-3 shrink-0 bg-primary text-primary-foreground hover:bg-foreground hover:text-background shadow-md shadow-emerald-500/30 disabled:opacity-40 gap-1.5"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          <span className="text-[11px] font-semibold">{tx("enter")}</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ========== LOADING ========== */}
            {isLoading && (
              <div className="min-h-[420px] flex items-center justify-center">
                <div className="text-center space-y-5 animate-fade-in">
                  <div className="relative mx-auto h-20 w-20">
                    <div className="absolute inset-0 rounded-full border-2 border-emerald-400/20" />
                    <div className="absolute inset-0 rounded-full border-t-2 border-emerald-400 animate-spin" />
                    <div className="absolute inset-2 rounded-full border-2 border-teal-400/20" />
                    <div className="absolute inset-2 rounded-full border-b-2 border-teal-400 animate-spin [animation-direction:reverse] [animation-duration:1.2s]" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Cpu className="h-7 w-7 text-emerald-300" />
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-foreground">
                      {tx("Analyzing your idea…")}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {tx("Variables, scenarios and risks. This takes about a minute.")}
                    </p>
                    <div className="mt-4 flex justify-center gap-1.5">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <span
                          key={i}
                          className="h-1.5 w-8 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 opacity-30 animate-pulse"
                          style={{ animationDelay: `${i * 150}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========== RESULT ========== */}
            {result && !isLoading && (
              <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col animate-fade-in">
                <TabsList
                  data-tour="flow-tabs"
                  className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/10 bg-background/50  p-1 h-auto w-auto self-start shrink-0"
                >
                  {[
                    { value: "summary", icon: Sparkles, label: "Summary" },
                    { value: "model", icon: Network, label: "Model" },
                    { value: "simulation", icon: BarChart3, label: "Scenarios" },
                    { value: "risk", icon: AlertTriangle, label: "Risk" },
                    { value: "report", icon: FileText, label: "Report" },
                    { value: "investigate", icon: MessageSquare, label: "Investigate" },
                    { value: "notes", icon: StickyNote, label: "Notes" },
                    { value: "history", icon: History, label: "History" },
                  ].map(({ value, icon: Icon, label }) => (
                    <TabsTrigger
                      key={value}
                      value={value}
                      data-tour={`flow-tab-${value}`}
                      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-sans border border-transparent text-muted-foreground hover:text-foreground hover:bg-white/10 data-[state=active]:bg-primary/20 data-[state=active]:text-foreground data-[state=active]:shadow-[0_0_15px_-5px_hsl(160_84%_55%)] data-[state=active]:border-emerald-400/30 transition-all"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden md:inline whitespace-nowrap">{tx(label)}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
                <p className="mt-3 text-xs text-muted-foreground">{tx("Figures estimated by an AI model from your description. No simulation is run.")}</p>
                <div className="flex-1 overflow-auto mt-4 pr-1">
                  <TabsContent value="summary" className="mt-0 animate-fade-in">
                    <BayesForgeSummary data={result} idea={idea} domain={domain} region={region} />
                  </TabsContent>
                  <TabsContent value="model" className="mt-0 animate-fade-in">
                    <BayesForgeNetworkGraph nodes={result.network.nodes} edges={result.network.edges} />
                  </TabsContent>
                  <TabsContent value="simulation" className="mt-0 animate-fade-in">
                    <BayesForgeSimulation data={result.simulation} />
                  </TabsContent>
                  <TabsContent value="risk" className="mt-0 animate-fade-in">
                    <BayesForgeRiskPanel data={result.risk} />
                  </TabsContent>
                  <TabsContent value="report" className="mt-0 animate-fade-in">
                    <BayesForgeReport data={result} idea={idea} domain={domain} region={region} />
                  </TabsContent>
                  <TabsContent value="investigate" className="mt-0 animate-fade-in h-full">
                    <FlowInvestigatePanel api={flowApi} />
                  </TabsContent>
                  <TabsContent value="notes" className="mt-0 animate-fade-in">
                    <FlowNotesPanel api={flowApi} />
                  </TabsContent>
                  <TabsContent value="history" className="mt-0 animate-fade-in">
                    <FlowHistoryPanel
                      api={flowApi}
                      onOpen={async (id) => {
                        const session = await flowApi.loadSession(id);
                        if (!session) return;
                        restoreResult({
                          idea: session.idea,
                          domain: session.domain,
                          region: session.region,
                          constraints: session.constraints,
                          result: session.result,
                          activeTab: "model",
                        });
                        setActiveTab("model");
                      }}
                    />
                  </TabsContent>
                </div>
              </Tabs>
            )}

            {/* ========== Bottom: Gamified Roadmap ==========
                Hidden on the Investigate tab — that tab already renders the roadmap,
                otherwise it would appear twice. */}
            {result && !isLoading && activeTab !== "investigate" && (
              <div className="mt-4 animate-fade-in">
                <FlowRoadmap api={flowApi} />
                <div className="mt-2 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetQueue}
                    className="text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{tx("New Flow")}</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
