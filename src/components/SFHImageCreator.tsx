import { tt } from "@/lib/tt";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useMembershipStatus } from "@/hooks/useMembershipStatus";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Download, Wand2, Crown, Upload, Pencil, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import geniusAiLogo from "@/assets/imaginaly-logo.png";

// Founder policy (2026-11-14): a user never sees a raw provider or
// transport error. platformMessage reads the function's own clean
// platform message out of the error response body when one exists
// and falls back to a clean platform sentence otherwise.
const CLEAN_IMAGE_FAIL = "Image generation couldn't complete right now. You were not charged — please try again in a moment.";
const CLEAN_EDIT_FAIL = "Image editing couldn't complete right now. You were not charged — please try again in a moment.";
async function platformMessage(error: unknown, fallback: string): Promise<string> {
  try {
    const ctx = (error as { context?: { json?: () => Promise<any> } })?.context;
    if (ctx && typeof ctx.json === "function") {
      const body = await ctx.json();
      if (body?.error === "limit_reached" || body?.code === "no_credits") return "__LIMIT__";
      if (typeof body?.message === "string" && body.message) return body.message;
    }
  } catch { /* no readable body — use the clean fallback */ }
  return fallback;
}

const STYLE_PRESETS = [
  { id: "none", label: "Auto", emoji: "✨" },
  { id: "photorealistic", label: "Photo", emoji: "📷" },
  { id: "digital_art", label: "Digital Art", emoji: "🎨" },
  { id: "watercolor", label: "Watercolor", emoji: "🖌️" },
  { id: "oil_painting", label: "Oil Paint", emoji: "🖼️" },
  { id: "anime", label: "Anime", emoji: "⛩️" },
  { id: "3d_render", label: "3D Render", emoji: "🧊" },
  { id: "sketch", label: "Sketch", emoji: "✏️" },
  { id: "pop_art", label: "Pop Art", emoji: "💥" },
];

const IMAGE_SIZES = [
  { id: "1024x1024", label: "Square (1:1)" },
  { id: "1920x1080", label: "Landscape (16:9)" },
  { id: "1080x1920", label: "Portrait (9:16)" },
  { id: "1280x720", label: "Wide (16:9)" },
  { id: "768x1024", label: "Tall (3:4)" },
  { id: "512x512", label: "Square small (1:1)" },
];

const PROMPT_SUGGESTIONS = [
  "A futuristic city skyline at golden hour with flying vehicles",
  "A serene Japanese garden with cherry blossoms and a koi pond",
  "An astronaut exploring a bioluminescent alien forest",
];

interface GeneratedImage {
  url: string;
  prompt: string;
  style: string;
  timestamp: number;
}

const SFHImageCreator = () => {
  const { user } = useAuth();
  const { isSubscribed } = useMembershipStatus();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [prompt, setPrompt] = useState("");
  const [stylePreset, setStylePreset] = useState("none");
  const [imageSize, setImageSize] = useState("1024x1024");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [editPrompt, setEditPrompt] = useState("");
  const [showEditPanel, setShowEditPanel] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  // Your gallery lives on the server: every generation is recorded, so
  // your images are still here after a refresh or on another device —
  // not just in this tab's memory.
  useEffect(() => {
    if (!user) return;
    let off = false;
    supabase
      .from("image_generation_usage")
      .select("image_url, prompt, style_preset, created_at")
      .eq("user_id", user.id)
      .not("image_url", "is", null)
      .order("created_at", { ascending: false })
      .limit(24)
      .then(({ data, error }) => {
        if (off || error || !data) return;
        const saved: GeneratedImage[] = data
          .filter((r) => r.image_url)
          .map((r) => ({
            url: r.image_url as string,
            prompt: r.prompt,
            style: r.style_preset || "none",
            timestamp: new Date(r.created_at).getTime(),
          }));
        setHistory((prev) => {
          const seen = new Set(prev.map((p) => p.url));
          return [...prev, ...saved.filter((s) => !seen.has(s.url))].slice(0, 24);
        });
      });
    return () => { off = true; };
  }, [user]);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({ title: tt("Enter a prompt"), description: tt("Describe the image you want to create"), variant: "destructive" });
      return;
    }

    setIsGenerating(true);
    try {
      const sizePromptSuffix = (() => {
        const [w, h] = imageSize.split("x").map(Number);
        if (w > h) return " in landscape format";
        if (h > w) return " in portrait format";
        return " in square format";
      })();

      const { data, error } = await supabase.functions.invoke("generate-sfh-image", {
        body: { prompt: prompt.trim() + sizePromptSuffix, stylePreset },
      });

      if (error) {
        // Founder policy (2026-11-14): users never see a raw
        // transport/provider error ("Edge Function returned a
        // non-2xx status code" and friends). Read the function's
        // own platform message from the response body when there is
        // one; otherwise show the clean platform message.
        const msg = await platformMessage(error, CLEAN_IMAGE_FAIL);
        if (msg === "__LIMIT__") { setShowUpgradeModal(true); return; }
        throw new Error(msg);
      }

      if (data?.error === "limit_reached") {
        setShowUpgradeModal(true);
        return;
      }

      if (data?.error) throw new Error(data.message || CLEAN_IMAGE_FAIL);

      setGeneratedImage(data.imageUrl);
      if (typeof data.credits === "number") setCreditBalance(data.credits);
      setHistory((prev) => [
        { url: data.imageUrl, prompt: prompt.trim(), style: stylePreset, timestamp: Date.now() },
        ...prev,
      ]);
      setShowEditPanel(false);
      toast({ title: tt("Image generated!"), description: tt("Your image is ready") });
    } catch (err: any) {
      console.error("Generation error:", err);
      toast({
        title: tt("Generation failed"),
        description: err.message || tt("Something went wrong. Try again."),
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEditImage = async () => {
    const imageToEdit = generatedImage || uploadedImage;
    if (!editPrompt.trim() || !imageToEdit) {
      toast({ title: tt("Enter an edit instruction"), description: tt("Describe what changes you want"), variant: "destructive" });
      return;
    }

    setIsEditing(true);
    try {
      const { data, error } = await supabase.functions.invoke("edit-sfh-image", {
        body: { editPrompt: editPrompt.trim(), imageUrl: imageToEdit },
      });

      if (error) {
        const msg = await platformMessage(error, CLEAN_EDIT_FAIL);
        if (msg === "__LIMIT__") { setShowUpgradeModal(true); return; }
        throw new Error(msg);
      }
      if (data?.error === "limit_reached") {
        setShowUpgradeModal(true);
        return;
      }
      if (data?.error) throw new Error(data.message || CLEAN_EDIT_FAIL);
      if (typeof data.credits === "number") setCreditBalance(data.credits);

      setGeneratedImage(data.imageUrl);
      setHistory((prev) => [
        { url: data.imageUrl, prompt: `Edit: ${editPrompt.trim()}`, style: "edited", timestamp: Date.now() },
        ...prev,
      ]);
      setEditPrompt("");
      setUploadedImage(null);
      toast({ title: tt("Image edited!"), description: tt("Your modified image is ready") });
    } catch (err: any) {
      console.error("Edit error:", err);
      toast({
        title: tt("Edit failed"),
        description: err.message || tt("Something went wrong. Try again."),
        variant: "destructive",
      });
    } finally {
      setIsEditing(false);
    }
  };

  const handleDownload = (url: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = `imaginaly-${Date.now()}.png`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/png", "image/jpeg", "image/jpg"];
    if (!validTypes.includes(file.type)) {
      toast({ title: tt("Invalid format"), description: tt("Please upload a PNG or JPG image"), variant: "destructive" });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast({ title: tt("File too large"), description: tt("Max file size is 10MB"), variant: "destructive" });
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setUploadedImage(dataUrl);
      setGeneratedImage(null);
      setShowEditPanel(true);
    };
    reader.readAsDataURL(file);
  };

  const usageLabel = creditBalance !== null ? `${creditBalance} Credits` : "3 Credits / image";

  const activeImage = generatedImage || uploadedImage;

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          
          <span className="text-sm font-medium text-muted-foreground">{tt("Usage")}</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isSubscribed ? "default" : "secondary"} className="text-xs">
            {isSubscribed && <Crown className="h-3 w-3 mr-1" />}
            {usageLabel}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 gap-4 min-h-0 overflow-hidden flex-col lg:flex-row">
        {/* Left Panel - Controls */}
        <div className="w-full lg:w-80 flex-shrink-0 space-y-4 overflow-y-auto">
          {/* Upload */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{tt("Upload Image")}</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-2"
              onClick={() => fileInputRef.current?.click()}
              disabled={isGenerating || isEditing}
            >
              <Upload className="h-4 w-4" />
              {tt("Upload PNG / JPG")}
            </Button>
          </div>

          {/* Prompt */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tt("Prompt")}</label>
            <Textarea
              placeholder={tt("Describe the image you want to create...")}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="resize-none text-sm"
              disabled={isGenerating}
            />
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setPrompt(s)}
                  className="text-[11px] px-2 py-1 rounded-full bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  disabled={isGenerating}
                >
                  {s.length > 35 ? s.substring(0, 35) + "…" : s}
                </button>
              ))}
            </div>
          </div>

          {/* Style */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tt("Style")}</label>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_PRESETS.map((style) => (
                <button
                  key={style.id}
                  onClick={() => setStylePreset(style.id)}
                  disabled={isGenerating}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                    stylePreset === style.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-muted/30 text-muted-foreground hover:bg-muted/60"
                  }`}
                >
                  <span>{style.emoji}</span>
                  <span>{tt(style.label)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Size */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">{tt("Image Size")}</label>
            <Select value={imageSize} onValueChange={setImageSize}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {IMAGE_SIZES.map((size) => (
                  <SelectItem key={size.id} value={size.id}>
                    {tt(size.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Generate */}
          <Button
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="w-full"
            size="lg"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {tt("Generating...")}
              </>
            ) : (
              <>
                <Wand2 className="mr-2 h-4 w-4" />
                {tt("Generate Image")}
              </>
            )}
          </Button>

          {/* Edit Panel */}
          {activeImage && (
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Pencil className="h-3 w-3" />
                  {tt("Edit Image")}
                </label>
                {uploadedImage && !generatedImage && (
                  <button onClick={() => { setUploadedImage(null); setShowEditPanel(false); }} className="text-muted-foreground hover:text-foreground">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Textarea
                placeholder={tt("Describe the edit: e.g. 'make it rainy', 'add a sunset sky'...")}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                rows={2}
                className="resize-none text-sm"
                disabled={isEditing}
              />
              <Button
                onClick={handleEditImage}
                disabled={isEditing || !editPrompt.trim()}
                variant="secondary"
                className="w-full"
              >
                {isEditing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {tt("Editing...")}
                  </>
                ) : (
                  <>
                    <Pencil className="mr-2 h-4 w-4" />
                    {tt("Apply Edit")}
                  </>
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Right Panel - Image Display */}
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
          {activeImage ? (
            <Card className="tech-card border-0 overflow-hidden flex-shrink-0">
              <CardContent className="p-0">
                <div className="relative group">
                  <img
                    src={activeImage}
                    alt={tt("Generated")}
                    className="w-full h-auto rounded-lg max-h-[60vh] object-contain bg-muted/20"
                  />
                  <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownload(activeImage)}
                    >
                      <Download className="h-4 w-4 mr-1" />
                      {tt("Download")}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm border border-dashed border-border rounded-lg min-h-[200px]">
              {tt("Generate or upload an image to get started")}
            </div>
          )}

          {/* History — persisted on the server, not just this session */}
          {history.length > 0 && (
            <div className="space-y-2 flex-shrink-0">
              <label className="text-xs font-medium text-muted-foreground">{tt("Your gallery — saved on the platform")}</label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {history.slice(0, 24).map((img, i) => (
                  <div
                    key={i}
                    className="relative group cursor-pointer rounded-lg overflow-hidden aspect-square"
                    onClick={() => { setGeneratedImage(img.url); setUploadedImage(null); }}
                  >
                    <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <p className="text-[10px] text-muted-foreground text-center flex-shrink-0">
        {tt("Powered by Imaginaly • AI-generated content")}
      </p>

      {/* Upgrade Modal */}
      <Dialog open={showUpgradeModal} onOpenChange={setShowUpgradeModal}>
        <DialogContent className="tech-card border-0 max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-primary" />
              {tt("You're out of Credits")}
            </DialogTitle>
            <DialogDescription>
              {tt("Each image, new or edited, costs 3 credits. Your plan refills Credits every month, or you can buy more whenever you need them.")}
            </DialogDescription>
          </DialogHeader>
          <Button
            onClick={() => {
              setShowUpgradeModal(false);
              window.location.href = "/memberships";
            }}
            className="w-full mt-2"
          >
            {tt("View Plans")}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SFHImageCreator;
