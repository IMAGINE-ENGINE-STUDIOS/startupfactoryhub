import { tt } from "@/lib/tt";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, ChevronLeft, ChevronRight, Play, Download, ImageIcon, Keyboard } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import "@/components/build/build.css";

interface Slide {
  id: string;
  title: string;
  content: string;
  backgroundColor: string;
  textColor: string;
  layout: "title" | "content" | "two-column" | "image";
  imageUrl?: string;
  imagePosition?: { x: number; y: number; width: number; height: number };
  animation?: "none" | "fade" | "slide" | "zoom";
  transition?: "none" | "fade" | "slide" | "zoom";
}

export function LightPaperPresentation() {
  const [slides, setSlides] = useState<Slide[]>([
    {
      id: "1",
      title: "Welcome to LightPaper",
      content: "Create stunning presentations with ease",
      backgroundColor: "#1a1a1a",
      textColor: "#ffffff",
      layout: "title",
      animation: "fade",
      transition: "fade"
    }
  ]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPresenting, setIsPresenting] = useState(false);
  const [showShortcutsDialog, setShowShortcutsDialog] = useState(false);
  const [projectTitle, setProjectTitle] = useState("Untitled Presentation");

  // Keyboard shortcuts
  useKeyboardShortcuts([
    { key: 'd', ctrl: true, handler: (e) => { e.preventDefault(); if (!isPresenting) { const newSlide = {...currentSlide, id: Date.now().toString()}; setSlides([...slides, newSlide]); toast.success(tt("Slide duplicated!")); } }, description: 'Duplicate slide' },
    { key: 'Delete', handler: () => { if (!isPresenting) deleteSlide(); }, description: 'Delete slide' },
    { key: 'F5', handler: (e) => { e.preventDefault(); setIsPresenting(true); }, description: 'Start presentation' },
    { key: 'Escape', handler: () => { if (isPresenting) setIsPresenting(false); }, description: 'Exit presentation' },
    { key: 'ArrowLeft', handler: () => prevSlide(), description: 'Previous slide' },
    { key: 'ArrowRight', handler: () => nextSlide(), description: 'Next slide' },
    { key: '/', ctrl: true, handler: (e) => { e.preventDefault(); setShowShortcutsDialog(true); }, description: 'Shortcuts' },
  ], true);

  const currentSlide = slides[currentSlideIndex];

  const addSlide = () => {
    const newSlide: Slide = {
      id: Date.now().toString(),
      title: "New Slide",
      content: "Add your content here",
      backgroundColor: "#ffffff",
      textColor: "#000000",
      layout: "content",
      animation: "none",
      transition: "fade"
    };
    setSlides([...slides, newSlide]);
    setCurrentSlideIndex(slides.length);
    toast.success(tt("Slide added!"));
  };

  const deleteSlide = () => {
    if (slides.length === 1) {
      toast.error(tt("Cannot delete the last slide"));
      return;
    }
    const newSlides = slides.filter((_, index) => index !== currentSlideIndex);
    setSlides(newSlides);
    setCurrentSlideIndex(Math.max(0, currentSlideIndex - 1));
    toast.success(tt("Slide deleted!"));
  };

  const updateSlide = (updates: Partial<Slide>) => {
    const newSlides = [...slides];
    newSlides[currentSlideIndex] = { ...currentSlide, ...updates };
    setSlides(newSlides);
  };

  const nextSlide = () => {
    if (currentSlideIndex < slides.length - 1) {
      setCurrentSlideIndex(currentSlideIndex + 1);
    }
  };

  const prevSlide = () => {
    if (currentSlideIndex > 0) {
      setCurrentSlideIndex(currentSlideIndex - 1);
    }
  };

  const exportPresentation = () => {
    const dataStr = JSON.stringify({ title: projectTitle, slides }, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${projectTitle}.json`;
    link.click();
    toast.success(tt("Presentation exported!"));
  };

  const handleImageUpload = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      // Validate file size (max 20MB)
      if (file.size > 20 * 1024 * 1024) {
        toast.error(tt("Image file size must be less than 20MB"));
        return;
      }

      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error(tt("Please upload a valid image file"));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        updateSlide({ imageUrl: e.target?.result as string });
        toast.success(tt("Image added!"));
      };
      reader.onerror = () => {
        toast.error(tt("Failed to load image"));
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <div>
      {!isPresenting ? (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 md:px-6">
            <button type="button" className="bld-quiet" onClick={addSlide}><Plus className="h-4 w-4" /> {tt("Add slide")}</button>
            <button type="button" className="bld-quiet" onClick={handleImageUpload}><ImageIcon className="h-4 w-4" /> {tt("Add image")}</button>
            <button type="button" className="bld-quiet" onClick={deleteSlide}><Trash2 className="h-4 w-4" /> {tt("Delete")}</button>
            <button type="button" className="bld-quiet" onClick={exportPresentation}><Download className="h-4 w-4" /> {tt("Export")}</button>
            <div className="flex items-center gap-1 sm:ms-auto">
              <button type="button" className="bld-icon border-0" onClick={() => setShowShortcutsDialog(true)} title={tt("Shortcuts")} aria-label={tt("Shortcuts")}><Keyboard className="h-4 w-4" /></button>
              <button type="button" className="bld-icon border-0" onClick={prevSlide} disabled={currentSlideIndex === 0} aria-label={tt("Previous slide")}><ChevronLeft className="h-4 w-4" /></button>
              <span className="text-sm tabular-nums">{currentSlideIndex + 1} / {slides.length}</span>
              <button type="button" className="bld-icon border-0" onClick={nextSlide} disabled={currentSlideIndex === slides.length - 1} aria-label={tt("Next slide")}><ChevronRight className="h-4 w-4" /></button>
              <button type="button" className="bld-btn ms-2" onClick={() => setIsPresenting(true)}><Play className="h-4 w-4" /> {tt("Present")}</button>
            </div>
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-4 p-3 md:p-6">
              <div
                className="flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-border p-[6%] text-center"
                style={{ backgroundColor: currentSlide.backgroundColor, color: currentSlide.textColor }}
              >
                <div className={`relative z-10 ${
                  currentSlide.animation === "fade" ? "animate-fade-in" :
                  currentSlide.animation === "slide" ? "animate-slide-in-right" :
                  currentSlide.animation === "zoom" ? "animate-scale-in" : ""
                }`}>
                  <h1 className="mb-[0.5em] text-2xl font-bold md:text-4xl xl:text-5xl">{currentSlide.title}</h1>
                  {currentSlide.imageUrl && (
                    <img src={currentSlide.imageUrl} alt={tt("Slide")} className="mx-auto mb-4 max-h-[300px] max-w-full rounded-lg object-contain" />
                  )}
                  <p className="max-w-3xl whitespace-pre-wrap text-sm md:text-xl">{currentSlide.content}</p>
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {slides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setCurrentSlideIndex(index)}
                    aria-current={index === currentSlideIndex}
                    className={`aspect-video w-32 flex-shrink-0 rounded border-2 ${index === currentSlideIndex ? "border-primary" : "border-border"}`}
                    style={{ backgroundColor: slide.backgroundColor }}
                  >
                    <span className="block truncate p-2 text-xs" style={{ color: slide.textColor }}>{slide.title}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4 border-t border-border p-3 md:p-6 lg:border-s lg:border-t-0">
              <div>
                <label className="bld-label mb-1.5 block">{tt("Title")}</label>
                <Input
                  value={currentSlide.title}
                  onChange={(e) => updateSlide({ title: e.target.value })}
                  placeholder={tt("Slide title")}
                />
              </div>
              <div>
                <label className="bld-label mb-1.5 block">{tt("Content")}</label>
                <Textarea
                  value={currentSlide.content}
                  onChange={(e) => updateSlide({ content: e.target.value })}
                  placeholder={tt("Slide content")}
                  rows={6}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="bld-label mb-1.5 block">{tt("Background")}</label>
                <input
                  type="color"
                  value={currentSlide.backgroundColor}
                  onChange={(e) => updateSlide({ backgroundColor: e.target.value })}
                  className="w-full h-10 cursor-pointer rounded"
                />
              </div>
              <div>
                <label className="bld-label mb-1.5 block">{tt("Text color")}</label>
                <input
                  type="color"
                  value={currentSlide.textColor}
                  onChange={(e) => updateSlide({ textColor: e.target.value })}
                  className="w-full h-10 cursor-pointer rounded"
                />
              </div>
              </div>
              <div>
                <label className="bld-label mb-1.5 block">{tt("Layout")}</label>
                <Select value={currentSlide.layout} onValueChange={(value) => updateSlide({ layout: value as Slide["layout"] })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="title">{tt("Title Slide")}</SelectItem>
                    <SelectItem value="content">{tt("Content")}</SelectItem>
                    <SelectItem value="two-column">{tt("Two Column")}</SelectItem>
                    <SelectItem value="image">{tt("Image")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="bld-label mb-1.5 block">{tt("Animation")}</label>
                <Select value={currentSlide.animation || "none"} onValueChange={(value) => updateSlide({ animation: value as Slide["animation"] })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{tt("None")}</SelectItem>
                    <SelectItem value="fade">{tt("Fade")}</SelectItem>
                    <SelectItem value="slide">{tt("Slide")}</SelectItem>
                    <SelectItem value="zoom">{tt("Zoom")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="bld-label mb-1.5 block">{tt("Transition")}</label>
                <Select value={currentSlide.transition || "fade"} onValueChange={(value) => updateSlide({ transition: value as Slide["transition"] })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{tt("None")}</SelectItem>
                    <SelectItem value="fade">{tt("Fade")}</SelectItem>
                    <SelectItem value="slide">{tt("Slide")}</SelectItem>
                    <SelectItem value="zoom">{tt("Zoom")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="fixed inset-0 z-50 bg-black">
          <div
            className="w-full h-full flex flex-col justify-center items-center text-center p-16"
              style={{
                backgroundColor: currentSlide.backgroundColor,
                color: currentSlide.textColor
              }}
            >
              <div className={`relative z-10 ${
                currentSlide.transition === "fade" ? "animate-fade-in" :
                currentSlide.transition === "slide" ? "animate-slide-in-right" :
                currentSlide.transition === "zoom" ? "animate-scale-in" : ""
              }`}>
                <h1 className="text-7xl font-bold mb-8">{currentSlide.title}</h1>
                {currentSlide.imageUrl && (
                  <img 
                    src={currentSlide.imageUrl} 
                    alt={tt("Slide")} 
                    className="max-w-full max-h-[500px] object-contain mx-auto mb-8 rounded-lg"
                  />
                )}
                <p className="text-4xl whitespace-pre-wrap max-w-5xl">{currentSlide.content}</p>
              </div>
            </div>
          <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 flex items-center gap-4 bg-black/80 p-4 rounded-lg">
            <Button variant="outline" size="sm" onClick={prevSlide} disabled={currentSlideIndex === 0}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-white text-sm">
              {currentSlideIndex + 1} / {slides.length}
            </span>
            <Button variant="outline" size="sm" onClick={nextSlide} disabled={currentSlideIndex === slides.length - 1}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setIsPresenting(false)}>
              {tt("Exit")}
            </Button>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Dialog */}
      <ShortcutsDialog
        open={showShortcutsDialog}
        onOpenChange={setShowShortcutsDialog}
        type="presentation"
      />
    </div>
  );
}
