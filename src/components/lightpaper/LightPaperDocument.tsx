import { tt } from "@/lib/tt";
import { fillSignatureField, markSignatureFields, signatureFieldFromEvent } from "@/lib/signatureFields";
import { cropSignatureCanvas } from "@/lib/signatureImage";
import { useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Undo, Redo, Save, Strikethrough, Calculator, Image, Palette, Moon, Sun, Highlighter, PenLine, Download, FileText, Search, Keyboard, MessageSquare, Users, WifiOff, Wifi, Upload, ZoomIn, ZoomOut, Maximize2, Eye, Edit3, Plus, Pipette, FlipHorizontal, FileType, ChevronLeft, ChevronRight, Volume2, History as HistoryIcon, BookOpen, Printer, FileSignature, FileDown, FilePlus } from "lucide-react";
import { addLightPaperMessage } from "./MessageCenter";

// Replace toast with message center - same API surface
const toast = {
  success: (msg: string) => addLightPaperMessage("success", msg),
  error: (msg: string) => addLightPaperMessage("error", msg),
  info: (msg: string) => addLightPaperMessage("info", msg),
  warning: (msg: string) => addLightPaperMessage("warning", msg),
  loading: (msg: string) => addLightPaperMessage("info", msg),
  dismiss: (_?: any) => {},
};
import { useLightPaperProjects, LightPaperProject } from "@/hooks/useLightPaperProjects";
import CollapsibleToolbar from "./CollapsibleToolbar";
import FloatingActionMenu from "./FloatingActionMenu";
import { ScientificCalculator } from "@/components/ScientificCalculator";
import { SearchDialog } from "./SearchDialog";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CommandHistory, Command } from "@/lib/commandHistory";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useDocumentCollaboration } from "@/hooks/useDocumentCollaboration";
import { LiveCursors } from "./LiveCursors";
import { CommentsSidebar } from "./CommentsSidebar";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { sanitizeHTML } from "@/utils/sanitize";
import { MobileToolbar } from "./MobileToolbar";
import { FileUploadDialog } from "./FileUploadDialog";
import SignaturePad from "@/components/sign/SignaturePad";
import { parseDocumentAsImages, parseDocumentForEditing } from "./AdvancedDocumentParser";
import { OverlayTextBox } from "./OverlayTextBox";
import { AIToolbar } from "./AIToolbar";
import { PageManagementPanel } from "./PageManagementPanel";
import { TextReader } from "./TextReader";
import geniusAILogo from "@/assets/genius-ai-logo.png";
import GeniusAIBubble from "./GeniusAIBubble";
import DOMPurify from "dompurify";
import LightPaperAISidebar, { type ApplyMode } from "./LightPaperAISidebar";
import { GeniusTaskRegistry } from "./GeniusTaskRegistry";
import { VersionHistoryPanel, DocumentVersion } from "./VersionHistoryPanel";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  scheduleDraftSave,
  flushDraftNow,
  loadDraft,
  clearDraft,
  type LightPaperDraft,
} from "@/lib/lightpaperDraft";

const FONTS = ["Arial", "Times New Roman", "Georgia", "Verdana", "Courier New", "Roboto", "Open Sans", "Lato", "Montserrat"];
const FONT_SIZES = ["12", "14", "16", "18", "20", "24", "28", "32", "36"];
const HIGHLIGHT_COLORS = ["#FFFF00", "#00FF00", "#00FFFF", "#FF00FF", "#FFA500", "transparent"];
const TEXT_COLORS = ["#000000", "#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF", "#00FFFF", "#FFA500", "#800080", "#FFFFFF"];

/**
 * Repairs legacy page data URLs whose base64 was wrapped, URL-safe, or
 * unpadded. Older rows also contain literal `...[truncated]` placeholders;
 * those are not images and must never be handed to the browser or re-saved.
 */
function normalizePageImageSource(source: unknown): string {
  if (typeof source !== "string") return "";
  const trimmed = source.trim();
  if (!trimmed || trimmed.includes("[truncated]")) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("blob:")) return trimmed;
  const match = /^(data:image\/[^;,]+;base64,)(.*)$/s.exec(trimmed);
  if (!match) return "";
  let encoded = match[2].replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (encoded.length < 32 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) return "";
  const remainder = encoded.length % 4;
  if (remainder) encoded += "=".repeat(4 - remainder);
  try {
    // Decode a small sample now so corrupt legacy rows fall back to their
    // editable content instead of rendering broken-image icons as pages.
    atob(encoded.slice(0, Math.min(encoded.length, 4096)).replace(/=+$/, ""));
  } catch {
    return "";
  }
  return `${match[1]}${encoded}`;
}

function normalizePageImages(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images.map(normalizePageImageSource).filter((image): image is string => Boolean(image));
}

// Page format configurations (dimensions in cm) - All MS Word & Google Docs formats
const PAGE_FORMATS = {
  // US Standard Formats (Microsoft Word)
  letter: { width: 21.59, height: 27.94, name: 'Letter (8.5" × 11")' },
  legal: { width: 21.59, height: 35.56, name: 'Legal (8.5" × 14")' },
  tabloid: { width: 27.94, height: 43.18, name: 'Tabloid (11" × 17")' },
  ledger: { width: 43.18, height: 27.94, name: 'Ledger (17" × 11")' },
  statement: { width: 13.97, height: 21.59, name: 'Statement (5.5" × 8.5")' },
  executive: { width: 18.415, height: 26.67, name: 'Executive (7.25" × 10.5")' },
  folio: { width: 21.0, height: 33.0, name: 'Folio (8.27" × 13")' },
  quarto: { width: 21.59, height: 27.5, name: 'Quarto (8.5" × 10.83")' },
  // ISO A Series
  a3: { width: 29.7, height: 42.0, name: "A3 (297 × 420 mm)" },
  a4: { width: 21.0, height: 29.7, name: "A4 (210 × 297 mm)" },
  a5: { width: 14.8, height: 21.0, name: "A5 (148 × 210 mm)" },
  a6: { width: 10.5, height: 14.8, name: "A6 (105 × 148 mm)" },
  // ISO B Series
  b4: { width: 25.0, height: 35.3, name: "B4 (250 × 353 mm)" },
  b5: { width: 17.6, height: 25.0, name: "B5 (176 × 250 mm)" },
  // JIS B Series (Japan - Google Docs)
  jisb4: { width: 25.7, height: 36.4, name: "JIS B4 (257 × 364 mm)" },
  jisb5: { width: 18.2, height: 25.7, name: "JIS B5 (182 × 257 mm)" },
  // Google Docs specific
  "10x15": { width: 25.4, height: 38.1, name: '10" × 15"' },
  "8x13": { width: 20.32, height: 33.02, name: '8" × 13"' },
};

const MARGIN_CM = 2.54; // 1 inch standard margin
const CM_TO_PX = 37.795275591; // Conversion factor for cm to pixels at 96dpi

type PageFormat = keyof typeof PAGE_FORMATS;
type Orientation = "portrait" | "landscape";

interface OverlayTextBoxData {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  backgroundColor: string;
  borderVisible: boolean;
}

interface LightPaperDocumentProps {
  selectedProject?: LightPaperProject | null;
  uploadedContent?: { content: string; title: string; metadata?: { detectedFormat?: string; fileType?: string; uploadMode?: 'edit' | 'view' } } | null;
  onContentLoaded?: () => void;
  /** When provided (Sign Studio), exposes a "send for signature" action in the editor */
  onPrepareSign?: () => void;
  /** Workspace-level mode controls rendered directly in the editor toolbar. */
  workspaceTools?: ReactNode;
}

export function LightPaperDocument({
  selectedProject,
  uploadedContent,
  onContentLoaded,
  onPrepareSign,
  workspaceTools,
}: LightPaperDocumentProps = {}) {
  const editorRef = useRef<HTMLDivElement>(null);
  // Tracks the most recently focused contentEditable surface (main editor or any docx page)
  // so that toolbar commands (bold, color, alignment, etc.) target the right element.
  const activeEditableRef = useRef<HTMLElement | null>(null);
  // Saved selection range so toolbar interactions (which steal focus) can still apply
  // formatting to the user's last selection inside the active editable.
  const savedRangeRef = useRef<Range | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingSignFieldRef = useRef<HTMLElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFont, setSelectedFont] = useState("Arial");
  const [selectedSize, setSelectedSize] = useState("14");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [projectTitle, setProjectTitle] = useState(() => {
    const now = new Date();
    return `Document - ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  });
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [currentVersionIndex, setCurrentVersionIndex] = useState(-1);
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random()}`);
  const [isDarkMode, setIsDarkMode] = useState(false); // Default to light mode
  const [selectedHighlight, setSelectedHighlight] = useState("#FFFF00");
  const [isHighlighterActive, setIsHighlighterActive] = useState(false);
  const [selectedTextColor, setSelectedTextColor] = useState("#000000");
  
  // Get today's date for default content
  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
  
  const [documentContent, setDocumentContent] = useState(`
    <h1 style="font-size: 14pt; font-weight: bold; margin-bottom: 0.5em; color: inherit;">Document Title</h1>
    <p style="font-size: 14pt; margin-bottom: 1.5em; color: inherit; opacity: 0.7;">${dateStr}</p>
    <p style="font-size: 14pt; color: inherit;">Start writing your document...</p>
  `);
  const [showSignDialog, setShowSignDialog] = useState(false);
  const [signatures, setSignatures] = useState<Array<{type: "draw" | "text", data: string, id: string}>>(() => {
    try {
      const saved = localStorage.getItem('lightpaper-signatures');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [signatureMode, setSignatureMode] = useState<"draw" | "text">("draw");
  const [textSignature, setTextSignature] = useState("");
  const [isDrawingSignature, setIsDrawingSignature] = useState(false);
  const lastSignPosRef = useRef({ x: 0, y: 0 });
  const signCanvasRef = useRef<HTMLCanvasElement>(null);
  const [draggingSignature, setDraggingSignature] = useState<{type: "draw" | "text", data: string, id: string} | null>(null);
  const [signaturePreviewPosition, setSignaturePreviewPosition] = useState<{x: number, y: number} | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const autoSaveProjectRef = useRef<NodeJS.Timeout>();
  const lastOverflowToastRef = useRef(0);
  const [showSearchDialog, setShowSearchDialog] = useState(false);
  const [showTextReader, setShowTextReader] = useState(false);
  const [showShortcutsDialog, setShowShortcutsDialog] = useState(false);
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0);
  const [currentSearchQuery, setCurrentSearchQuery] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(
    typeof window !== 'undefined' && window.innerWidth < 768 ? 1 : 0.75
  );
  const userZoomedRef = useRef(false);
  // Shrinks the whole page stack so the sheet always fits the viewport width on mobile.
  const [fitZoom, setFitZoom] = useState(1);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1); // kept for compat but effectiveTotalPages is used for navigation
  const saveTimeoutRef = useRef<NodeJS.Timeout>();
  const commandHistory = useRef(new CommandHistory());
  const { user } = useAuth();
  const { isOnline } = useNetworkStatus();
  
  // Page format and view mode states
  const [pageFormat, setPageFormat] = useState<PageFormat>("a4");
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [viewMode, setViewMode] = useState(false);
  const [viewModeImages, setViewModeImages] = useState<string[]>([]);
  const [visiblePage, setVisiblePage] = useState(1); // Track currently visible page in scrollable view
  const [overlayTextBoxes, setOverlayTextBoxes] = useState<OverlayTextBoxData[]>([]);
  const [isColorPickerActive, setIsColorPickerActive] = useState(false);
  const [selectedTextBoxId, setSelectedTextBoxId] = useState<string | null>(null);
  const [placingTextBox, setPlacingTextBox] = useState(false); // Text box anchored to cursor mode
  const [isEditingText, setIsEditingText] = useState(false);
  const [pages, setPages] = useState<string[]>(['']);
  const [showPagePanel, setShowPagePanel] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showTaskRegistry, setShowTaskRegistry] = useState(false);

  const [editTextLayers, setEditTextLayers] = useState<any[][]>([]); // Per-page text layer items for hybrid editing
  const [editTextViewportSize, setEditTextViewportSize] = useState<{ width: number; height: number } | null>(null);
  const [uploadSource, setUploadSource] = useState<'edit' | 'view' | null>(null); // Tracks user intent from FileUploadDialog
  const [uploadedFileType, setUploadedFileType] = useState<'pdf' | 'docx' | null>(null); // Track file type for mode switching
  const [originalFile, setOriginalFile] = useState<File | null>(null); // Store original file for re-parsing (DOCX view→edit)
  const [docxEditablePages, setDocxEditablePages] = useState<string[]>([]); // Per-page editable HTML for DOCX Edit Mode
  const [docxEditableStyles, setDocxEditableStyles] = useState<string>(''); // Collected styles from docx-preview

  // Derive totalPages from pages array to avoid sync issues
  const effectiveTotalPages = docxEditablePages.length > 0 ? docxEditablePages.length : (viewMode && viewModeImages.length > 0 ? viewModeImages.length : Math.max(pages.length, 1));

  // Repair the currently mounted editor too (including after hot reload). This
  // prevents a document that was already open with legacy truncated image
  // placeholders from staying stuck on broken Page 1 / Page 2 thumbnails.
  useEffect(() => {
    if (!viewMode || viewModeImages.length === 0) return;
    const renderableImages = normalizePageImages(viewModeImages);
    if (renderableImages.length === viewModeImages.length) return;

    if (renderableImages.length > 0) {
      setViewModeImages(renderableImages);
      setTotalPages(renderableImages.length);
      setCurrentPage((page) => Math.min(page, renderableImages.length));
      setVisiblePage((page) => Math.min(page, renderableImages.length));
      return;
    }

    const recoveredHtml = pages.find((page) => typeof page === "string" && page.trim()) || documentContent;
    setViewMode(false);
    setViewModeImages([]);
    setCurrentPage(1);
    setVisiblePage(1);
    setTotalPages(Math.max(pages.length, 1));
    if (recoveredHtml) setDocumentContent(recoveredHtml);
    toast.warning(tt("The damaged page preview was removed. The editable document page has been restored."));
  }, [viewMode, viewModeImages, pages, documentContent]);

  // Scale PDF reconstructed content to fit within the editor container
  const scalePdfContentToFit = useCallback((container: HTMLDivElement | null) => {
    if (!container) return;
    const innerContent = container.querySelector('.pdf-inner-content') as HTMLElement;
    if (!innerContent) return;
    
    const pageContentEl = container.closest('.page-content') as HTMLElement;
    if (!pageContentEl) return;
    
    const availableWidth = pageContentEl.clientWidth;
    const availableHeight = pageContentEl.clientHeight;
    
    const vpWidth = parseFloat(innerContent.getAttribute('data-viewport-width') || '0');
    const vpHeight = parseFloat(innerContent.getAttribute('data-viewport-height') || '0');
    
    if (vpWidth <= 0 || vpHeight <= 0) return;
    
    const scaleX = availableWidth / vpWidth;
    const scaleY = availableHeight / vpHeight;
    const scale = Math.min(scaleX, scaleY, 1.0);
    
    innerContent.style.transform = `scale(${scale})`;
    innerContent.style.transformOrigin = 'top left';
  }, []);
  const [geniusBubblePos, setGeniusBubblePos] = useState<{ x: number; y: number } | null>(null);

  // Allow the floating Genius chat bubble (or any host page) to open the in-editor Genius panel
  useEffect(() => {
    const open = () => setGeniusBubblePos({ x: 24, y: window.innerHeight - 120 });
    window.addEventListener("lightpaper-open-genius", open);
    return () => window.removeEventListener("lightpaper-open-genius", open);
  }, []);

  const {
    saveProject
  } = useLightPaperProjects("document");

  // Real-time collaboration
  const {
    cursors,
    comments,
    myColor,
    addComment,
    updateComment,
    deleteComment,
    updateCursor,
  } = useDocumentCollaboration({
    projectId: currentProjectId,
    enabled: !!currentProjectId,
  });

  // Throttled cursor position tracking
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !currentProjectId) return;

    let lastUpdate = 0;
    const THROTTLE_MS = 100; // Update max 10 times per second

    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      if (now - lastUpdate < THROTTLE_MS) return;

      const rect = editor.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      updateCursor(x, y);
      lastUpdate = now;
    };

    editor.addEventListener('mousemove', handleMouseMove);
    return () => editor.removeEventListener('mousemove', handleMouseMove);
  }, [currentProjectId, updateCursor]);

  // Allow external surfaces (Sign hub) to open the LightPaper upload dialog
  useEffect(() => {
    const open = () => setShowUploadDialog(true);
    window.addEventListener('lightpaper-open-upload', open);
    return () => window.removeEventListener('lightpaper-open-upload', open);
  }, []);

  // Remove hard-coded dark mode styles - use theme-aware classes instead
  // This effect now does nothing intentionally - theme is handled by CSS
  useEffect(() => {
    // Removed hard-coded backgroundColor and color styles
    // Theme is now properly handled by CSS variables
  }, []);


  // Initialize signature canvas with transparent background
  useEffect(() => {
    const canvas = signCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Clear canvas with transparency
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [showSignDialog]);

  // Initialize signature canvas when dialog opens
  useEffect(() => {
    if (showSignDialog && signCanvasRef.current) {
      const canvas = signCanvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Set drawing properties
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      }
    }
  }, [showSignDialog]);

  // Initialize pages with default content if empty
  useEffect(() => {
    if (pages.length === 0 || (pages.length === 1 && pages[0] === '')) {
      const initialContent = documentContent || `<p style="font-size: 14pt; color: inherit;">Start writing...</p>`;
      setPages([initialContent]);
      setTotalPages(1);
    }
  }, []);

  // Load uploaded content - ENHANCED for View Mode
  useEffect(() => {
    if (!uploadedContent) return;
    const loadContent = async () => {
    
    console.log('Loading uploaded content', uploadedContent.content.substring(0, 100));
    
    try {
      // TRY TO PARSE AS JSON (View Mode or Hybrid Mode)
      const parsed = JSON.parse(uploadedContent.content);
      
      if (parsed.mode === 'docx-editable' && parsed.editablePages && Array.isArray(parsed.editablePages)) {
        console.log(`✓ DOCX Editable Mode: ${parsed.editablePages.length} pages`);
        
        // Set editable pages state
        setDocxEditablePages(parsed.editablePages);
        setDocxEditableStyles(parsed.styles || '');
        setViewMode(false);
        setViewModeImages([]);
        setEditMode(true);
        setEditTextLayers([]);
        setTotalPages(parsed.editablePages.length);
        setCurrentPage(1);
        setVisiblePage(1);
        setUploadSource(uploadedContent.metadata?.uploadMode || 'edit');
        setUploadedFileType((uploadedContent.metadata?.fileType as 'pdf' | 'docx') || null);
        
        // Set format if detected
        const detFormat = parsed.metadata?.detectedFormat || uploadedContent.metadata?.detectedFormat;
        if (detFormat && detFormat in PAGE_FORMATS) {
          setPageFormat(detFormat as PageFormat);
        }
        
        if (editorRef.current) editorRef.current.innerHTML = '';
        setDocumentContent('');
        
        toast.success(tt("DOCX loaded: {0} editable pages", parsed.editablePages.length));
        setProjectTitle(uploadedContent.title);
        setCurrentProjectId(null);
        onContentLoaded?.();
        return;
      }
      
      if ((parsed.mode === 'view' || parsed.mode === 'hybrid') && parsed.images && Array.isArray(parsed.images)) {
        console.log(`✓ ${parsed.mode === 'hybrid' ? 'Hybrid' : 'View'} Mode: ${parsed.images.length} pages with images`);
        
        // Accept supported data URLs and stored HTTPS page assets, while
        // removing legacy truncated/corrupt page strings.
        const validImages = normalizePageImages(parsed.images);
        
        if (validImages.length === 0) throw new Error('No renderable page images found');
        
        console.log(`✓ Validated ${validImages.length} images`);
        
        // Set state
        setViewMode(true);
        setViewModeImages(validImages);
        setDocxEditablePages([]); // Clear editable pages
        setTotalPages(validImages.length);
        setCurrentPage(1);
        setVisiblePage(1);
        
        // Track upload source and file type from metadata
        setUploadSource(uploadedContent.metadata?.uploadMode || (parsed.mode === 'hybrid' ? 'edit' : 'view'));
        setUploadedFileType((uploadedContent.metadata?.fileType as 'pdf' | 'docx') || null);
        
        // Handle hybrid mode text layers
        if (parsed.mode === 'hybrid' && parsed.textLayers && Array.isArray(parsed.textLayers)) {
          setEditTextLayers(parsed.textLayers);
          setEditMode(true); // Auto-enable edit mode for hybrid
          // Store viewport dimensions for percentage-based positioning
          if (parsed.metadata?.dimensions) {
            setEditTextViewportSize(parsed.metadata.dimensions);
          } else {
            // Fallback: use standard page dimensions if metadata missing
            const pageDims = getPageDimensions();
            setEditTextViewportSize({ width: pageDims.width * CM_TO_PX, height: pageDims.height * CM_TO_PX });
            console.log('⚠ Using fallback viewport size from page dimensions');
          }
          console.log(`✓ Loaded text layers for ${parsed.textLayers.length} pages`);
        } else {
          setEditTextLayers([]);
          setEditTextViewportSize(null);
        }
        
        // Set format if detected (from JSON metadata or upload metadata)
        const detFormat = parsed.metadata?.detectedFormat || parsed.detectedFormat || uploadedContent.metadata?.detectedFormat;
        if (detFormat && detFormat in PAGE_FORMATS) {
          setPageFormat(detFormat as PageFormat);
          toast.info(tt("Format: {0}", String(PAGE_FORMATS[detFormat as PageFormat]?.name || detFormat.toUpperCase())));
        }
        
        // Clear editor to prevent JSON from showing
        if (editorRef.current) {
          editorRef.current.innerHTML = '';
        }
        setDocumentContent('');
        
        const modeLabel = parsed.mode === 'hybrid' ? 'Edit Mode (hybrid)' : 'View Mode';
        toast.success(tt("{0}: {1} pages loaded", modeLabel, validImages.length));
        setProjectTitle(uploadedContent.title);
        setCurrentProjectId(null);
        onContentLoaded?.();
        return; // EXIT - don't run Edit Mode logic
      }
    } catch (e) {
      // NOT JSON: Regular HTML content (Edit Mode)
      console.log('Edit Mode: Loading HTML content');
    }
    
    // EDIT MODE LOGIC (only runs if JSON parse failed or not view mode)
    // For reconstructed PDF/DOCX pages, switch to View Mode for pixel-perfect display
    // This avoids the fragile html2canvas-on-cloned-HTML approach
    const htmlContent = uploadedContent.content;
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const reconstructedPages = doc.querySelectorAll('.pdf-page-reconstructed, .docx-page-wrapper');
    
    if (reconstructedPages.length > 0) {
      // Render each reconstructed page to a canvas image using html2canvas in a hidden container
      const pageImages: string[] = [];
      
      const hiddenContainer = document.createElement('div');
      hiddenContainer.style.position = 'absolute';
      hiddenContainer.style.left = '-9999px';
      hiddenContainer.style.top = '0';
      document.body.appendChild(hiddenContainer);
      
      for (let i = 0; i < reconstructedPages.length; i++) {
        const pageEl = reconstructedPages[i] as HTMLElement;
        const clone = pageEl.cloneNode(true) as HTMLElement;
        
        const innerContent = clone.querySelector('.pdf-inner-content') as HTMLElement;
        let renderWidth = 816;
        let renderHeight = 1056;
        
        if (innerContent) {
          const vpW = parseFloat(innerContent.getAttribute('data-viewport-width') || '0');
          const vpH = parseFloat(innerContent.getAttribute('data-viewport-height') || '0');
          if (vpW > 0 && vpH > 0) {
            renderWidth = vpW;
            renderHeight = vpH;
            innerContent.style.transform = 'none';
          }
        }
        
        clone.style.width = `${renderWidth}px`;
        clone.style.height = `${renderHeight}px`;
        clone.style.overflow = 'hidden';
        clone.style.background = 'white';
        clone.style.position = 'relative';
        
        hiddenContainer.innerHTML = '';
        hiddenContainer.appendChild(clone);
        
        await new Promise(resolve => setTimeout(resolve, 150));
        
        try {
          const canvas = await html2canvas(clone, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff',
            width: renderWidth,
            height: renderHeight,
            logging: false
          });
          pageImages.push(canvas.toDataURL('image/png'));
        } catch (err) {
          console.error(`Failed to render page ${i + 1}:`, err);
        }
      }
      
      document.body.removeChild(hiddenContainer);
      
      if (pageImages.length > 0) {
        // Detect format from first reconstructed page
        const firstInner = reconstructedPages[0]?.querySelector('.pdf-inner-content');
        if (firstInner) {
          const vpW = parseFloat(firstInner.getAttribute('data-viewport-width') || '0');
          const vpH = parseFloat(firstInner.getAttribute('data-viewport-height') || '0');
          if (vpW > 0 && vpH > 0) {
            const pdfWidthPt = vpW / 1.5;
            const pdfHeightPt = vpH / 1.5;
            const pdfWidthMm = (pdfWidthPt / 72) * 25.4;
            const pdfHeightMm = (pdfHeightPt / 72) * 25.4;
            const tolerance = 10;
            const formats: Record<string, { w: number; h: number }> = {
              letter: { w: 215.9, h: 279.4 }, legal: { w: 215.9, h: 355.6 },
              a4: { w: 210, h: 297 }, a3: { w: 297, h: 420 },
              a5: { w: 148, h: 210 }, tabloid: { w: 279.4, h: 431.8 },
            };
            for (const [name, dims] of Object.entries(formats)) {
              if ((Math.abs(pdfWidthMm - dims.w) < tolerance && Math.abs(pdfHeightMm - dims.h) < tolerance) ||
                  (Math.abs(pdfWidthMm - dims.h) < tolerance && Math.abs(pdfHeightMm - dims.w) < tolerance)) {
                setPageFormat(name in PAGE_FORMATS ? name as PageFormat : 'letter');
                setOrientation(pdfWidthMm > pdfHeightMm ? 'landscape' : 'portrait');
                break;
              }
            }
          }
        }
        
        setViewMode(true);
        setViewModeImages(pageImages);
        setTotalPages(pageImages.length);
        setCurrentPage(1);
        setVisiblePage(1);
        
        if (editorRef.current) editorRef.current.innerHTML = '';
        setDocumentContent('');
        
        toast.success(tt("Document loaded: {0} pages (layout preserved)", pageImages.length));
        setProjectTitle(uploadedContent.title);
        setCurrentProjectId(null);
        onContentLoaded?.();
        return;
      }
    }
    
    // Fallback: plain HTML content (PDF text-flow, typed content, etc.)
    setViewMode(false);
    setViewModeImages([]);
    setDocxEditablePages([]);
    setDocxEditableStyles('');
    setEditTextLayers([]);
    setEditTextViewportSize(null);
    setEditMode(true); // Auto-select edit mode for uploaded files
    setUploadSource(uploadedContent.metadata?.uploadMode || 'edit');
    setUploadedFileType((uploadedContent.metadata?.fileType as 'pdf' | 'docx') || null);
    
    // Apply detected format from upload metadata
    const detFormat = uploadedContent.metadata?.detectedFormat;
    if (detFormat && detFormat in PAGE_FORMATS) {
      setPageFormat(detFormat as PageFormat);
      console.log(`[LightPaper] Applied detected format: ${detFormat}`);
    }
    
    // Wrap DOCX content to fill the page width properly
    const fileType = uploadedContent.metadata?.fileType;
    let finalHtml = htmlContent;
    if (fileType === 'docx' || fileType === 'pdf') {
      // Ensure content fills the page by wrapping with proper styling
      finalHtml = `<div style="width: 100%; min-height: 100%; font-size: 12pt; line-height: 1.5; word-wrap: break-word; overflow-wrap: break-word;">${htmlContent}</div>`;
    }
    
    setDocumentContent(finalHtml);
    setTotalPages(1);
    setCurrentPage(1);
    
    if (editorRef.current) {
      editorRef.current.innerHTML = finalHtml;
      editorRef.current.contentEditable = 'true';
      editorRef.current.style.cursor = 'text';
      
      // Trigger overflow pagination after DOM settles
      // Dispatch synthetic input events to trigger the existing overflow handler
      const triggerPagination = (iteration: number) => {
        if (iteration > 3000) return;
        requestAnimationFrame(() => {
          setTimeout(() => {
            const editor = editorRef.current;
            if (!editor) return;
            const pageContentEl = editor.parentElement;
            if (pageContentEl && editor.scrollHeight > pageContentEl.clientHeight + 2) {
              editor.dispatchEvent(new Event('input', { bubbles: true }));
              triggerPagination(iteration + 1);
            } else if (iteration === 3000) {
              // Safety check: warn if content still seems too large for one page
              if (editor.scrollHeight > pageContentEl!.clientHeight * 1.5) {
                console.warn('[LightPaper] HTML pagination may have failed — content still overflows after max iterations');
              }
            }
          }, 100);
        });
      };
      // Initial delay to let the DOM render
      requestAnimationFrame(() => triggerPagination(0));
    }
    
    toast.success(tt("Document loaded"));
    setProjectTitle(uploadedContent.title);
    setCurrentProjectId(null);
    onContentLoaded?.();
    };
    loadContent();
  }, [uploadedContent, onContentLoaded]);

  // Auto-save uploaded files that don't have a project ID yet
  useEffect(() => {
    if (currentProjectId || !user || !projectTitle) return;
    // Only auto-save if there's actual content (view mode images or editor content)
    const hasContent = (viewMode && viewModeImages.length > 0) || 
                       (editorRef.current && editorRef.current.innerHTML && editorRef.current.innerHTML !== '<p style="font-size: 14pt; color: inherit;">Start writing...</p>');
    if (!hasContent) return;

    const timer = setTimeout(async () => {
      try {
        setIsSaving(true);
        const content = buildSaveContent();
        const result = await saveProject(projectTitle, "document", content, undefined, { silent: true });
        if (result) {
          setCurrentProjectId(result.id);
          setLastSaved(new Date());
        }
      } catch (err) {
        console.error('Auto-save new project failed:', err);
      } finally {
        setIsSaving(false);
      }
    }, 400); // Persist uploaded files almost immediately so a crash doesn't lose them
    return () => clearTimeout(timer);
  }, [viewMode, viewModeImages.length, projectTitle, currentProjectId, user]);

  // -------- Crash-safety draft (IndexedDB) --------
  // Persist the current working snapshot locally on EVERY change so the file
  // stays open across reloads/crashes even before it is saved to the cloud.
  const hasRestoredDraftRef = useRef(false);

  useEffect(() => {
    // Skip the very first render before we know whether a project was loaded;
    // we still want to record drafts even for unsaved uploads.
    const hasAnyContent =
      (viewMode && viewModeImages.length > 0) ||
      (editTextLayers && editTextLayers.length > 0) ||
      (overlayTextBoxes && overlayTextBoxes.length > 0) ||
      (documentContent && documentContent.length > 0) ||
      (pages && pages.length > 1) ||
      (pages && pages[0] && pages[0].length > 0);
    if (!hasAnyContent) return;
    const draft: LightPaperDraft = {
      projectId: currentProjectId,
      title: projectTitle,
      content: buildSaveContent(),
      savedAt: Date.now(),
    };
    scheduleDraftSave(draft, 300);
  }, [
    currentProjectId,
    projectTitle,
    documentContent,
    pages,
    viewMode,
    viewModeImages,
    editTextLayers,
    overlayTextBoxes,
    selectedFont,
    selectedSize,
    isDarkMode,
    pageFormat,
    orientation,
  ]);

  // Restore the local draft on first mount if there is no remote project to load.
  useEffect(() => {
    if (hasRestoredDraftRef.current) return;
    if (selectedProject || uploadedContent) {
      // The parent is providing an explicit document — skip draft restore and
      // let that load take over.
      hasRestoredDraftRef.current = true;
      return;
    }
    hasRestoredDraftRef.current = true;
    (async () => {
      const draft = await loadDraft();
      if (!draft || !draft.content) return;
      const content = draft.content as any;
      try {
        if (draft.projectId) setCurrentProjectId(draft.projectId);
        if (draft.title) setProjectTitle(draft.title);
        const restoredImages = normalizePageImages(content.viewModeImages);
        if (content.viewMode && restoredImages.length > 0) {
          setViewMode(true);
          setViewModeImages(restoredImages);
          setTotalPages(restoredImages.length);
          setCurrentPage(content.currentPage || 1);
          setVisiblePage(content.currentPage || 1);
          if (content.editTextLayers) setEditTextLayers(content.editTextLayers);
          if (content.editTextViewportSize) setEditTextViewportSize(content.editTextViewportSize);
          if (content.overlayTextBoxes) setOverlayTextBoxes(content.overlayTextBoxes);
          if (content.pageFormat) setPageFormat(content.pageFormat);
          if (content.orientation) setOrientation(content.orientation);
          if (content.uploadedFileType) setUploadedFileType(content.uploadedFileType);
        } else if (content.html || (Array.isArray(content.pages) && content.pages.length > 0)) {
          const recoveredHtml = content.html || content.pages[0] || documentContent;
          setViewMode(false);
          setViewModeImages([]);
          setDocumentContent(recoveredHtml);
          if (editorRef.current) editorRef.current.innerHTML = recoveredHtml;
          if (content.font) setSelectedFont(content.font);
          if (content.size) setSelectedSize(content.size);
          if (content.pages && Array.isArray(content.pages)) setPages(content.pages);
          if (content.overlayTextBoxes) setOverlayTextBoxes(content.overlayTextBoxes);
          if (content.pageFormat) setPageFormat(content.pageFormat);
          if (content.orientation) setOrientation(content.orientation);
        }
        toast.success(tt("Restored your last working draft"));
      } catch (err) {
        console.error("Draft restore failed:", err);
      }
    })();
    // Run once on mount; we intentionally do not depend on selectedProject so
    // a later project-load just replaces the draft via the writer effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Flush draft synchronously when the tab is about to close.
  useEffect(() => {
    const handler = () => {
      const draft: LightPaperDraft = {
        projectId: currentProjectId,
        title: projectTitle,
        content: buildSaveContent(),
        savedAt: Date.now(),
      };
      // Fire-and-forget — best effort before unload.
      void flushDraftNow(draft);
    };
    window.addEventListener("beforeunload", handler);
    window.addEventListener("pagehide", handler);
    return () => {
      window.removeEventListener("beforeunload", handler);
      window.removeEventListener("pagehide", handler);
    };
  }, [currentProjectId, projectTitle]);






  useEffect(() => {
    const pageCount = viewMode && viewModeImages.length > 0 ? viewModeImages.length : docxEditablePages.length;
    if (pageCount === 0) return;
    
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageNum = parseInt(entry.target.id.replace('page-', ''));
            if (!isNaN(pageNum)) {
              setVisiblePage(pageNum);
              setCurrentPage(pageNum); // Keep currentPage in sync for navigation
            }
          }
        });
      },
      {
        threshold: 0.5, // Page is considered visible when 50% is in view
        rootMargin: '0px'
      }
    );
    
    // Small delay to ensure DOM is ready
    const timeoutId = setTimeout(() => {
      for (let i = 0; i < pageCount; i++) {
        const pageEl = document.getElementById(`page-${i + 1}`);
        if (pageEl) observer.observe(pageEl);
      }
    }, 100);
    
    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, [viewMode, viewModeImages, docxEditablePages]);

  // Sync documentContent to editor when it changes (but not during user input)
  const isUserTyping = useRef(false);
  useEffect(() => {
    if (editorRef.current && documentContent && !isUserTyping.current) {
      // Parse content to extract the current page
      const parser = new DOMParser();
      const doc = parser.parseFromString(documentContent, 'text/html');
      const pages = doc.querySelectorAll('.pdf-page-reconstructed, .docx-page-wrapper');
      
      if (pages.length > 0) {
        // Display only the current page
        const currentPageElement = pages[currentPage - 1];
        if (currentPageElement) {
          editorRef.current.innerHTML = currentPageElement.outerHTML;
          // Apply CSS scaling for PDF pages
          requestAnimationFrame(() => {
            scalePdfContentToFit(editorRef.current);
          });
        }
      } else {
        // No structured pages, display all content
        editorRef.current.innerHTML = documentContent;
      }
    }
  }, [documentContent, currentPage, scalePdfContentToFit]);

  // Load project and versions when selectedProject changes
  useEffect(() => {
    if (!selectedProject || selectedProject.project_type !== "document") return;
    const loadProjectWithVersions = async () => {
      setCurrentProjectId(selectedProject.id);
      setProjectTitle(selectedProject.title);
      const content = selectedProject.content as any;
      
      if (content) {
        // Restore view mode images if saved
        const restoredImages = normalizePageImages(content.viewModeImages);
        if (content.viewMode && restoredImages.length > 0) {
          setViewMode(true);
          setViewModeImages(restoredImages);
          setTotalPages(restoredImages.length);
          setCurrentPage(content.currentPage || 1);
          setVisiblePage(content.currentPage || 1);
          if (content.editTextLayers) setEditTextLayers(content.editTextLayers);
          if (content.editTextViewportSize) setEditTextViewportSize(content.editTextViewportSize);
          if (content.overlayTextBoxes) setOverlayTextBoxes(content.overlayTextBoxes);
          if (content.pageFormat) setPageFormat(content.pageFormat);
          if (content.orientation) setOrientation(content.orientation);
          if (content.uploadedFileType) setUploadedFileType(content.uploadedFileType);
          if (editorRef.current) editorRef.current.innerHTML = '';
          setDocumentContent('');
          toast.success(tt("Document restored"));
        } else {
          // Reset view mode when loading a non-view saved project
          setViewMode(false);
          setViewModeImages([]);

          const recoveredHtml = content.html || (Array.isArray(content.pages) ? content.pages[0] : "");
          if (recoveredHtml) {
            setDocumentContent(recoveredHtml);
            
            if (editorRef.current) {
              editorRef.current.innerHTML = recoveredHtml;
            }
            
            if (content.font) setSelectedFont(content.font);
            if (content.size) setSelectedSize(content.size);
            if (content.totalPages) setTotalPages(content.totalPages);
            if (content.currentPage) setCurrentPage(content.currentPage);
            if (content.darkMode !== undefined) {
              setIsDarkMode(content.darkMode);
              const pageElement = document.querySelector('.page') as HTMLElement;
              if (pageElement) {
                pageElement.style.backgroundColor = content.darkMode ? 'black' : 'white';
                pageElement.style.color = content.darkMode ? 'white' : 'black';
              }
              if (editorRef.current) {
                editorRef.current.style.color = content.darkMode ? 'white' : 'black';
              }
            }
            if (content.pageFormat) setPageFormat(content.pageFormat);
            if (content.orientation) setOrientation(content.orientation);
            if (content.overlayTextBoxes) setOverlayTextBoxes(content.overlayTextBoxes);

            if (content.pages && Array.isArray(content.pages)) {
              setPages(content.pages);
            } else {
              setPages([recoveredHtml]);
            }

            toast.success(tt("Document loaded successfully"));
          }
        }
      }

      // Load version history for this session
      await loadVersionHistory();
      
      // Clean up old versions on load
      if (user?.id) {
        const { cleanupOldVersions } = await import('@/utils/versionCleanup');
        const result = await cleanupOldVersions(user.id);
        if (result.success && result.deletedCount > 0) {
          console.log(`Cleaned up ${result.deletedCount} old versions`);
        }
      }
    };
    
    loadProjectWithVersions();
  }, [selectedProject?.id]);

  // Cleanup temporary versions on logout or unmount
  useEffect(() => {
    const cleanupOnLogout = async () => {
      try {
        const user = (await supabase.auth.getUser()).data.user;
        if (user) {
          await supabase.from('document_versions').delete().eq('user_id', user.id).eq('session_id', sessionId).eq('is_temporary', true);
        }
      } catch (error) {
        console.error('Error cleaning up versions:', error);
      }
    };

    // Listen for auth state changes
    const {
      data: {
        subscription
      }
    } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        cleanupOnLogout();
      }
    });

    // Cleanup on unmount
    return () => {
      subscription.unsubscribe();
      cleanupOnLogout();
    };
  }, [sessionId]);

  // Load version history from database
  const loadVersionHistory = async () => {
    try {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return;
      const {
        data,
        error
      } = await supabase.from('document_versions').select('*').eq('user_id', user.id).eq('session_id', sessionId).eq('is_temporary', true).order('version_number', {
        ascending: true
      });
      if (error) throw error;
      if (data && data.length > 0) {
        setVersions(data);
        setCurrentVersionIndex(data.length - 1);
      }
    } catch (error) {
      console.error('Error loading version history:', error);
    }
  };

  // Save version to database with rich metadata
  const saveVersionToDatabase = async (
    html: string,
    changeType: "autosave" | "manual" | "upload" | "restore" | "initial" = "autosave",
    changeDescription?: string
  ) => {
    try {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return;
      const versionNumber = versions.length;

      // Count words from html
      const plainText = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const wordCount = plainText ? plainText.split(" ").filter(Boolean).length : 0;

      // Generate a description if not provided
      const description = changeDescription ||
        (changeType === "autosave" ? `Auto-saved at ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}` :
         changeType === "manual" ? `Saved manually` :
         changeType === "upload" ? `Uploaded document` :
         changeType === "restore" ? `Restored from version ${versionNumber}` :
         `Version ${versionNumber + 1}`);

      const {
        data,
        error
      } = await supabase.from('document_versions').insert({
        user_id: user.id,
        project_id: currentProjectId,
        session_id: sessionId,
        content: {
          html,
          font: selectedFont,
          size: selectedSize,
          darkMode: isDarkMode,
          meta: {
            change_type: changeType,
            change_description: description,
            word_count: wordCount,
            project_title: projectTitle,
          }
        },
        version_number: versionNumber,
        is_temporary: true
      }).select().single();
      if (error) throw error;
      if (data) {
        setVersions(prev => [...prev, data]);
        setCurrentVersionIndex(versions.length);
      }
    } catch (error) {
      console.error('Error saving version:', error);
    }
  };

  // Save current page content to pages array
  const saveCurrentPageContent = () => {
    if (editorRef.current) {
      const content = editorRef.current.innerHTML;
      setPages(prevPages => {
        const newPages = [...prevPages];
        newPages[currentPage - 1] = content;
        return newPages;
      });
    }
  };

  // Handle page selection with content save/load
  const handlePageSelect = (newPage: number) => {
    // Clamp to valid range
    const maxPage = viewMode ? viewModeImages.length : pages.length;
    const targetPage = Math.max(1, Math.min(newPage, maxPage));
    if (targetPage === currentPage && !viewMode) return;
    
    // Save current page content first (edit mode only)
    if (!viewMode) {
      saveCurrentPageContent();
    }
    
    // Switch to new page
    setCurrentPage(targetPage);
    setVisiblePage(targetPage);
    
    // In view mode, scroll to the target page
    if (viewMode && viewModeImages.length > 0) {
      setTimeout(() => {
        const pageEl = document.getElementById(`page-${targetPage}`);
        if (pageEl) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 50);
      return;
    }
    
    // Load new page content into editor
    if (editorRef.current && pages[targetPage - 1] !== undefined) {
      editorRef.current.innerHTML = pages[targetPage - 1];
      setDocumentContent(pages[targetPage - 1]);
    }
  };

  // Auto-save version with debounce
  const autoSaveVersion = (html: string) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      saveVersionToDatabase(html, "autosave");
    }, 2000); // Save after 2 seconds of inactivity
  };

  // Auto-save project to database (overwrites existing file)
  const autoSaveProject = useCallback(() => {
    if (!currentProjectId || !user) return;
    if (autoSaveProjectRef.current) {
      clearTimeout(autoSaveProjectRef.current);
    }
    autoSaveProjectRef.current = setTimeout(async () => {
      try {
        setIsSaving(true);
        const content = buildSaveContent();
        const saved = await saveProject(projectTitle, "document", content, currentProjectId, { silent: true });
        if (saved?.id && saved.id !== currentProjectId) setCurrentProjectId(saved.id);
        if (saved) setLastSaved(new Date());
      } catch (err) {
        console.error('Auto-save failed:', err);
      } finally {
        setIsSaving(false);
      }
    }, 800); // Fast auto-save so crashes lose at most ~1 second of work
  }, [currentProjectId, user, documentContent, pages, selectedFont, selectedSize, isDarkMode, currentPage, pageFormat, orientation, viewMode, viewModeImages, editTextLayers, overlayTextBoxes, projectTitle, saveProject]);

  // Cloud auto-save on any state that affects document content (text boxes,
  // PDF text-layer edits, pages, formatting…). The hook itself debounces.
  useEffect(() => {
    if (!currentProjectId || !user) return;
    autoSaveProject();
  }, [
    overlayTextBoxes,
    editTextLayers,
    pages,
    viewModeImages,
    selectedFont,
    selectedSize,
    isDarkMode,
    pageFormat,
    orientation,
    projectTitle,
    autoSaveProject,
    currentProjectId,
    user,
  ]);

  /**
   * Split an arbitrary HTML string into as many pages as needed, measuring
   * against the real page-content box (respects format, margins, font & size).
   */
  const splitHtmlIntoPages = useCallback((html: string): string[] => {
    const editor = editorRef.current;
    if (!editor || !html.trim()) return html.trim() ? [html] : [];

    const parent = editor.parentElement;
    const maxH = parent
      ? parent.clientHeight - 2
      : ((getPageDimensions().height - MARGIN_CM * 2) * CM_TO_PX);
    const width = editor.clientWidth || (parent?.clientWidth ?? 0);
    if (maxH <= 0 || width <= 0) return [html];

    const meas = document.createElement('div');
    meas.style.cssText = `position:absolute;left:-99999px;top:0;visibility:hidden;width:${width}px;`;
    (parent || document.body).appendChild(meas);

    const src = document.createElement('div');
    src.innerHTML = html;

    const out: string[] = [];
    const makePage = () => {
      const p = document.createElement('div');
      p.className = editor.className;
      p.style.width = `${width}px`;
      p.style.fontFamily = selectedFont;
      p.style.fontSize = `${selectedSize}px`;
      meas.appendChild(p);
      return p;
    };

    let current = makePage();
    const nodes = Array.from(src.childNodes);

    for (const n of nodes) {
      const clone = n.cloneNode(true);
      current.appendChild(clone);
      if (current.scrollHeight > maxH && current.childNodes.length > 1) {
        current.removeChild(clone);
        out.push(current.innerHTML);
        current = makePage();
        current.appendChild(clone);
      }
    }
    if (current.innerHTML.trim()) out.push(current.innerHTML);

    meas.remove();
    return out.length ? out : [html];
  }, [selectedFont, selectedSize, pageFormat, orientation]);

  // Auto-page creation: detect when content overflows the page

  const checkAndHandleOverflow = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || viewMode) return;

    // Calculate max content height from page format (in px)
    // Use the page-content element's clientHeight for accuracy (accounts for zoom)
    const pageContentEl = editor.parentElement;
    const maxContentHeightPx = pageContentEl
      ? pageContentEl.clientHeight - 2 // small buffer
      : ((getPageDimensions().height - (MARGIN_CM * 2)) * CM_TO_PX);

    // Check if editor content exceeds allowable area
    if (editor.scrollHeight <= maxContentHeightPx + 2) return;

    // Find the split point: accumulate child offsets
    const children = Array.from(editor.childNodes);
    if (children.length === 0) return;

    let splitIndex = -1;

    for (let i = 0; i < children.length; i++) {
      const child = children[i] as HTMLElement;
      // Use offsetTop + offsetHeight relative to editor for zoom-independent measurement
      if (child.offsetTop !== undefined && child.offsetHeight !== undefined) {
        const childBottom = child.offsetTop + child.offsetHeight;
        if (childBottom > maxContentHeightPx) {
          splitIndex = i;
          break;
        }
      } else if (child.nodeType === Node.TEXT_NODE) {
        // Wrap loose text nodes in a span to measure
        const wrapper = document.createElement('span');
        editor.replaceChild(wrapper, child);
        wrapper.appendChild(child);
        const bottom = wrapper.offsetTop + wrapper.offsetHeight;
        // Unwrap
        editor.replaceChild(child, wrapper);
        if (bottom > maxContentHeightPx) {
          splitIndex = i;
          break;
        }
      }
    }

    // If splitIndex is 0, the very first element overflows — still need to split
    // (put it on a new page if it's not the only content)
    if (splitIndex === -1) return;

    // Ensure we move at least one element to the next page
    const effectiveSplitIndex = Math.max(splitIndex, 1);
    // But if there's only one child and it overflows, we can't split further
    if (children.length === 1 && splitIndex === 0) return;

    const overflowNodes = children.slice(effectiveSplitIndex);
    const overflowHtml = overflowNodes.map(n => {
      if (n instanceof HTMLElement) return n.outerHTML;
      if (n.nodeType === Node.TEXT_NODE) return `<p>${n.textContent || ''}</p>`;
      return '';
    }).join('');

    overflowNodes.forEach(n => editor.removeChild(n));

    const currentHtml = editor.innerHTML;

    // Split the overflow into AS MANY pages as needed (no 1-page limit)
    const overflowPages = splitHtmlIntoPages(overflowHtml);

    // Use functional state updates to avoid stale closures
    setPages(prevPages => {
      const newPages = [...prevPages];
      newPages[currentPage - 1] = currentHtml;
      const tail = overflowPages.length ? overflowPages : [overflowHtml];
      if (newPages[currentPage]) {
        // merge last overflow chunk with the existing next page
        tail[tail.length - 1] = tail[tail.length - 1] + newPages[currentPage];
        newPages.splice(currentPage, 1, ...tail);
      } else {
        newPages.splice(currentPage, 0, ...tail);
      }
      return newPages;
    });
    // totalPages will be derived from pages.length via effectiveTotalPages

    // Throttle: a 100+ page generation would otherwise fire 100+ toasts.
    const nowTs = Date.now();
    if (nowTs - lastOverflowToastRef.current > 6000) {
      lastOverflowToastRef.current = nowTs;
      toast.info(
        overflowPages.length > 1
          ? tt("Content flowed into {0} new pages", overflowPages.length)
          : tt("Content moved to page {0}", currentPage + 1)
      );
    }
  }, [currentPage, viewMode, pageFormat, orientation, splitHtmlIntoPages]);


  // Handle content changes and auto-save
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const handleInput = () => {
      isUserTyping.current = true;
      const html = editor.innerHTML;
      setDocumentContent(html);
      
      setPages(prevPages => {
        const newPages = [...prevPages];
        newPages[currentPage - 1] = html;
        return newPages;
      });
      
      autoSaveVersion(html);
      autoSaveProject();

      // Check for overflow after DOM settles
      setTimeout(checkAndHandleOverflow, 300);

      setTimeout(() => {
        isUserTyping.current = false;
      }, 100);
    };
    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData?.getData('text/plain') || '';
      document.execCommand('insertText', false, text);
      setTimeout(checkAndHandleOverflow, 500);
    };
    const handleMouseUp = () => {
      if (isHighlighterActive) {
        const selection = window.getSelection();
        if (selection && selection.toString().length > 0) {
          applyHighlight(selectedHighlight);
        }
      }
    };
    editor.addEventListener('input', handleInput);
    editor.addEventListener('paste', handlePaste);
    editor.addEventListener('mouseup', handleMouseUp);
    return () => {
      editor.removeEventListener('input', handleInput);
      editor.removeEventListener('paste', handlePaste);
      editor.removeEventListener('mouseup', handleMouseUp);
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (autoSaveProjectRef.current) {
        clearTimeout(autoSaveProjectRef.current);
      }
    };
  }, [isHighlighterActive, selectedHighlight, checkAndHandleOverflow, autoSaveProject]);

  // Navigate version history from database
  const goToPreviousVersion = async () => {
    if (currentVersionIndex > 0 && editorRef.current && versions.length > 0) {
      const newIndex = currentVersionIndex - 1;
      const version = versions[newIndex];
      if (version && version.content) {
        editorRef.current.innerHTML = version.content.html;
        if (version.content.font) setSelectedFont(version.content.font);
        if (version.content.size) setSelectedSize(version.content.size);
        if (version.content.darkMode !== undefined) {
          setIsDarkMode(version.content.darkMode);
          const pageElement = document.querySelector('.page') as HTMLElement;
          if (pageElement) {
            pageElement.style.backgroundColor = version.content.darkMode ? 'black' : 'white';
            pageElement.style.color = version.content.darkMode ? 'white' : 'black';
          }
          if (editorRef.current) {
            editorRef.current.style.color = version.content.darkMode ? 'white' : 'black';
          }
        }
        setCurrentVersionIndex(newIndex);
        toast.success(tt("Restored version {0}", newIndex + 1));
      }
    } else {
      toast.info(tt("No previous versions available"));
    }
  };
  const goToNextVersion = async () => {
    if (currentVersionIndex < versions.length - 1 && editorRef.current) {
      const newIndex = currentVersionIndex + 1;
      const version = versions[newIndex];
      if (version && version.content) {
        editorRef.current.innerHTML = version.content.html;
        if (version.content.font) setSelectedFont(version.content.font);
        if (version.content.size) setSelectedSize(version.content.size);
        if (version.content.darkMode !== undefined) {
          setIsDarkMode(version.content.darkMode);
          const pageElement = document.querySelector('.page') as HTMLElement;
          if (pageElement) {
            pageElement.style.backgroundColor = version.content.darkMode ? 'black' : 'white';
            pageElement.style.color = version.content.darkMode ? 'white' : 'black';
          }
          if (editorRef.current) {
            editorRef.current.style.color = version.content.darkMode ? 'white' : 'black';
          }
        }
        setCurrentVersionIndex(newIndex);
        toast.success(tt("Restored version {0}", newIndex + 1));
      }
    } else {
      toast.info(tt("No later versions available"));
    }
  };

  // Keyboard shortcuts
  useKeyboardShortcuts([
    { key: 'b', ctrl: true, handler: () => execCommand('bold'), description: 'Bold' },
    { key: 'i', ctrl: true, handler: () => execCommand('italic'), description: 'Italic' },
    { key: 'u', ctrl: true, handler: () => execCommand('underline'), description: 'Underline' },
    { key: 's', ctrl: true, handler: (e) => { e.preventDefault(); handleQuickSave(); }, description: 'Save' },
    { key: 'z', ctrl: true, handler: () => goToPreviousVersion(), description: 'Undo' },
    { key: 'y', ctrl: true, handler: () => goToNextVersion(), description: 'Redo' },
    { key: 'f', ctrl: true, handler: (e) => { e.preventDefault(); setShowSearchDialog(true); }, description: 'Find' },
    { key: '/', ctrl: true, handler: (e) => { e.preventDefault(); setShowShortcutsDialog(true); }, description: 'Shortcuts' },
  ], true);

  // Search functionality — works across native editor, DOCX editable pages, and PDF text layers
  const handleSearch = (query: string, options: { caseSensitive: boolean; wholeWord: boolean }) => {
    let content = '';
    
    // Gather searchable text based on current mode
    if (viewMode && editTextLayers.length > 0) {
      // PDF view/edit mode: search across all text layer spans
      content = editTextLayers.flat().map((item: any) => item.text || '').join(' ');
    } else if (viewMode && docxEditablePages.length > 0) {
      // DOCX view mode with editable pages
      const tempDiv = document.createElement('div');
      docxEditablePages.forEach(page => { tempDiv.innerHTML += page; });
      content = tempDiv.textContent || '';
    } else if (editorRef.current) {
      // Native editor mode
      content = editorRef.current.textContent || '';
    }

    if (!content) {
      toast.info(tt("No searchable content found"));
      return;
    }
    
    const searchContent = options.caseSensitive ? content : content.toLowerCase();
    const searchQuery = options.caseSensitive ? query : query.toLowerCase();
    
    const matches: number[] = [];
    let index = 0;
    
    while (true) {
      index = searchContent.indexOf(searchQuery, index);
      if (index === -1) break;
      
      if (options.wholeWord) {
        const before = index > 0 ? searchContent[index - 1] : ' ';
        const after = index + searchQuery.length < searchContent.length ? searchContent[index + searchQuery.length] : ' ';
        if (/\w/.test(before) || /\w/.test(after)) {
          index += 1;
          continue;
        }
      }
      
      matches.push(index);
      index += searchQuery.length;
    }
    
    setSearchMatches(matches);
    setCurrentSearchIndex(0);
    setCurrentSearchQuery(query);
    
    if (matches.length > 0) {
      highlightSearchMatch(matches[0], query.length);
      toast.success(tt("Found {0} match{1}", matches.length, String(matches.length > 1 ? 'es' : '')));
    } else {
      toast.info(tt("No matches found"));
    }
  };

  const highlightSearchMatch = (matchIndex: number, length: number) => {
    // For native editor: use TreeWalker to find and select the text node at the offset
    if (editorRef.current && !viewMode) {
      const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
      let charCount = 0;
      let node: Node | null;
      
      while ((node = walker.nextNode())) {
        const nodeLen = (node.textContent || '').length;
        if (charCount + nodeLen > matchIndex) {
          const offset = matchIndex - charCount;
          try {
            const range = document.createRange();
            range.setStart(node, offset);
            range.setEnd(node, Math.min(offset + length, nodeLen));
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            
            // Scroll the matched text into view
            const rect = range.getBoundingClientRect();
            const container = editorRef.current.closest('.overflow-auto');
            if (container && rect) {
              const containerRect = container.getBoundingClientRect();
              if (rect.top < containerRect.top || rect.bottom > containerRect.bottom) {
                const tempSpan = document.createElement('span');
                range.insertNode(tempSpan);
                tempSpan.scrollIntoView({ behavior: 'smooth', block: 'center' });
                tempSpan.parentNode?.removeChild(tempSpan);
              }
            }
          } catch (e) {
            console.warn('[Search] Could not select match:', e);
          }
          return;
        }
        charCount += nodeLen;
      }
    }
    
    // For PDF text layers: highlight the matching span
    if (viewMode && editTextLayers.length > 0) {
      // Remove previous highlights
      document.querySelectorAll('.pdf-search-highlight').forEach(el => {
        (el as HTMLElement).style.outline = '';
        (el as HTMLElement).style.backgroundColor = '';
        el.classList.remove('pdf-search-highlight');
      });
      
      // Find which span contains this character offset
      let charCount = 0;
      for (let pageIdx = 0; pageIdx < editTextLayers.length; pageIdx++) {
        for (let spanIdx = 0; spanIdx < editTextLayers[pageIdx].length; spanIdx++) {
          const text = editTextLayers[pageIdx][spanIdx].text || '';
          if (charCount + text.length > matchIndex) {
            // Found the span — highlight it
            const selector = `[data-original-text="${CSS.escape(text)}"]`;
            const el = document.querySelector(selector);
            if (el) {
              (el as HTMLElement).style.outline = '2px solid hsl(var(--primary))';
              (el as HTMLElement).style.backgroundColor = 'rgba(255, 255, 0, 0.3)';
              el.classList.add('pdf-search-highlight');
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
          }
          charCount += text.length + 1; // +1 for the space join
        }
      }
    }
  };

  const goToNextMatch = () => {
    if (searchMatches.length === 0) return;
    const nextIndex = (currentSearchIndex + 1) % searchMatches.length;
    setCurrentSearchIndex(nextIndex);
    highlightSearchMatch(searchMatches[nextIndex], currentSearchQuery.length);
  };

  const goToPreviousMatch = () => {
    if (searchMatches.length === 0) return;
    const prevIndex = (currentSearchIndex - 1 + searchMatches.length) % searchMatches.length;
    setCurrentSearchIndex(prevIndex);
    highlightSearchMatch(searchMatches[prevIndex], currentSearchQuery.length);
  };

  const getActiveEditable = (): HTMLElement | null => {
    // Prefer the most recently focused editable surface; fall back to main editor.
    if (activeEditableRef.current && document.contains(activeEditableRef.current)) {
      return activeEditableRef.current;
    }
    return editorRef.current;
  };

  // Save current selection if it's inside the active editable. Call this on every
  // selection change inside an editable so toolbar clicks (which blur the editable)
  // can restore the user's selection before running execCommand.
  const saveSelection = () => {
    const target = getActiveEditable();
    if (!target) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (target.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = (): boolean => {
    const target = getActiveEditable();
    const range = savedRangeRef.current;
    if (!target || !range) return false;
    if (!target.contains(range.commonAncestorContainer)) return false;
    target.focus();
    const sel = window.getSelection();
    if (!sel) return false;
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  };

  const execCommand = (command: string, value?: string) => {
    const target = getActiveEditable();
    if (!target) return;
    // Restore prior selection if toolbar interaction stole focus.
    const sel = window.getSelection();
    const selInside = sel && sel.rangeCount > 0 && target.contains(sel.getRangeAt(0).commonAncestorContainer);
    if (!selInside) restoreSelection();
    target.focus();

    document.execCommand(command, false, value);
    const updatedTarget = getActiveEditable();
    if (updatedTarget?.classList.contains('pdf-text-span')) {
      const pageIndex = Number(updatedTarget.dataset.pageIndex);
      const textIndex = Number(updatedTarget.dataset.textIndex);
      if (Number.isFinite(pageIndex) && Number.isFinite(textIndex)) {
        const pdfUpdates: Record<string, any> = { text: updatedTarget.innerText || '' };
        if (command === 'bold') {
          pdfUpdates.fontWeight = document.queryCommandState('bold') ? 'bold' : 'normal';
          updatedTarget.style.fontWeight = pdfUpdates.fontWeight;
        }
        if (command === 'italic') {
          pdfUpdates.fontStyle = document.queryCommandState('italic') ? 'italic' : 'normal';
          updatedTarget.style.fontStyle = pdfUpdates.fontStyle;
        }
        if (command === 'foreColor' && value) {
          pdfUpdates.color = value;
          updatedTarget.style.color = value;
          updatedTarget.style.caretColor = value;
        }
        if (command === 'justifyLeft' || command === 'justifyCenter' || command === 'justifyRight' || command === 'justifyFull') {
          const align = command === 'justifyCenter' ? 'center' : command === 'justifyRight' ? 'right' : command === 'justifyFull' ? 'justify' : 'left';
          pdfUpdates.textAlign = align;
          updatedTarget.style.textAlign = align;
        }
        updatePdfTextLayerItem(pageIndex, textIndex, pdfUpdates);
      }
    }
    saveSelection();
    if (command === "insertUnorderedList") toast.success(tt("Bullet list created"));
    else if (command === "insertOrderedList") toast.success(tt("Numbered list created"));
  };
  const applyHeading = (tag: string) => {
    const target = getActiveEditable();
    if (!target) return;
    target.focus();

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      toast.error(tt("Please select text first"));
      return;
    }

    try {
      document.execCommand('formatBlock', false, `<${tag}>`);
      toast.success(tt("Applied {0}", tag.toUpperCase()));
    } catch (error) {
      console.error('Error applying heading:', error);
      toast.error(tt("Failed to apply heading"));
    }
  };
  const toggleDarkMode = () => {
    const newDarkMode = !isDarkMode;
    setIsDarkMode(newDarkMode);
    
    const pageElement = document.querySelector('.page') as HTMLElement;
    
    if (newDarkMode) {
      // Dark mode: black background, white text
      if (pageElement) {
        pageElement.style.backgroundColor = 'black';
        pageElement.style.color = 'white';
        
        // Update list styles for dark mode
        const lists = pageElement.querySelectorAll('ul, ol, li');
        lists.forEach((list) => {
          (list as HTMLElement).style.color = 'white';
        });
      }
      if (editorRef.current) {
        editorRef.current.style.color = 'white';
      }
      toast.success(tt("Dark mode enabled"));
    } else {
      // Light mode: white background, black text
      if (pageElement) {
        pageElement.style.backgroundColor = 'white';
        pageElement.style.color = 'black';
        
        // Update list styles for light mode
        const lists = pageElement.querySelectorAll('ul, ol, li');
        lists.forEach((list) => {
          (list as HTMLElement).style.color = 'black';
        });
      }
      if (editorRef.current) {
        editorRef.current.style.color = 'black';
      }
      toast.success(tt("Light mode enabled"));
    }
  };

  const applyHighlight = (color: string) => {
    if (editorRef.current) {
      editorRef.current.focus();
      execCommand("hiliteColor", color);
      if (color === "transparent") {
        toast.success(tt("Highlight removed"));
        setIsHighlighterActive(false);
      } else {
        toast.success(tt("Text highlighted"));
      }
    }
  };

  const activateHighlighter = (color: string) => {
    setSelectedHighlight(color);
    if (color === "transparent") {
      setIsHighlighterActive(false);
      toast.info(tt("Highlighter deactivated"));
    } else {
      setIsHighlighterActive(true);
      toast.success(tt("Highlighter active - select text to highlight"));
    }
  };

  // Signature functions
  const startDrawingSignature = (e: React.MouseEvent<HTMLCanvasElement> | React.Touch) => {
    if (signatureMode !== "draw") return;
    if ('preventDefault' in e) e.preventDefault();
    setIsDrawingSignature(true);
    const canvas = signCanvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      lastSignPosRef.current = { x, y };
    }
  };

  const drawSignature = (e: React.MouseEvent<HTMLCanvasElement> | React.Touch) => {
    if (!isDrawingSignature || signatureMode !== "draw") return;
    if ('preventDefault' in e) e.preventDefault();
    
    const canvas = signCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (ctx && canvas) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      ctx.beginPath();
      ctx.moveTo(lastSignPosRef.current.x, lastSignPosRef.current.y);
      ctx.lineTo(x, y);
      ctx.stroke();

      lastSignPosRef.current = { x, y };
    }
  };

  const stopDrawingSignature = () => {
    if (isDrawingSignature && signCanvasRef.current) {
      // Save as transparent PNG cropped to the strokes only (no background block)
      const signatureData = cropSignatureCanvas(signCanvasRef.current);
      setSignatures([
        ...signatures,
        {
          type: "draw",
          data: signatureData,
          id: Date.now().toString()
        }
      ]);
      clearSignCanvas();
      toast.success(tt("Signature saved!"));
    }
    setIsDrawingSignature(false);
  };

  const clearSignCanvas = () => {
    const canvas = signCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (ctx && canvas) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Reinitialize drawing properties
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      toast.success(tt("Canvas cleared"));
    }
  };

  const addTextSignature = () => {
    if (!textSignature.trim()) {
      toast.error(tt("Please enter text for signature"));
      return;
    }
    setSignatures([
      ...signatures,
      {
        type: "text",
        data: textSignature,
        id: Date.now().toString()
      }
    ]);
    setTextSignature("");
    toast.success(tt("Signature added!"));
  };

  const insertSignature = (signature: {type: "draw" | "text", data: string, id: string}) => {
    // Auto signature line: the user clicked a detected "______" field first
    const field = pendingSignFieldRef.current;
    if (field && field.isConnected) {
      fillSignatureField(field, { type: signature.type, data: signature.data });
      pendingSignFieldRef.current = null;
      setShowSignDialog(false);
      if (editorRef.current) setDocumentContent(editorRef.current.innerHTML);
      toast.success(tt("Signature placed on the line"));
      return;
    }
    setDraggingSignature({ ...signature, id: Date.now().toString() });
    setShowSignDialog(false);
    toast.info(tt("Click/tap on the document to place the signature. Press Escape to cancel."));
  };

  // ── Auto signature fields: detect long underscore runs and make them clickable
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const timer = window.setTimeout(() => {
      if (document.activeElement === editorRef.current) return; // don't disturb typing
      const created = markSignatureFields(container);
      if (created > 0) {
        toast.info(
          tt("{0} signature line{1} detected — click the blue line to sign", created, String(created > 1 ? "s" : ""))
        );
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [documentContent, pages, viewMode, editMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onClick = (e: MouseEvent) => {
      const field = signatureFieldFromEvent(e);
      if (!field) return;
      e.preventDefault();
      e.stopPropagation();
      pendingSignFieldRef.current = field;
      setShowSignDialog(true);
    };
    container.addEventListener("click", onClick, true);
    return () => container.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!showSignDialog) pendingSignFieldRef.current = null;
  }, [showSignDialog]);

  // Persist signatures to localStorage
  useEffect(() => {
    try { localStorage.setItem('lightpaper-signatures', JSON.stringify(signatures)); } catch {}
  }, [signatures]);

  // Handle signature placement — single placement then exit
  useEffect(() => {
    if (!draggingSignature || !containerRef.current) return;

    const container = containerRef.current;
    const pages = Array.from(container.querySelectorAll('.page')) as HTMLElement[];
    if (pages.length === 0) return;

    const getPageFromPoint = (clientX: number, clientY: number) => {
      for (const page of pages) {
        const rect = page.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom && clientX >= rect.left && clientX <= rect.right) {
          return page;
        }
      }
      // Find nearest page
      let closest = pages[0];
      let minDist = Infinity;
      for (const page of pages) {
        const rect = page.getBoundingClientRect();
        const cy = rect.top + rect.height / 2;
        const dist = Math.abs(clientY - cy);
        if (dist < minDist) { minDist = dist; closest = page; }
      }
      return closest;
    };

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? (e.touches[0]?.clientX ?? 0) : e.clientX;
      const clientY = 'touches' in e ? (e.touches[0]?.clientY ?? 0) : e.clientY;
      const page = getPageFromPoint(clientX, clientY);
      const pageRect = page.getBoundingClientRect();
      // Calculate position relative to page, accounting for zoom
      const relX = clientX - pageRect.left;
      const relY = clientY - pageRect.top;
      setSignaturePreviewPosition({ x: relX, y: relY });
    };

    const createSignatureElement = (sig: typeof draggingSignature, parentPage: HTMLElement, x: number, y: number) => {
      if (!sig) return;
      const sigWidth = 120;
      const sigHeight = 40;
      const placedX = x - sigWidth / 2;
      const placedY = y - sigHeight / 2;

      const signatureElement = document.createElement('div');
      signatureElement.contentEditable = "false";
      signatureElement.id = `sig-placed-${Date.now()}`;
      signatureElement.style.cssText = `
        position: absolute;
        cursor: move;
        padding: 4px 8px;
        border: 2px dashed #3b82f6;
        background: transparent;
        left: ${Math.max(0, placedX)}px;
        top: ${Math.max(0, placedY)}px;
        z-index: 100;
        width: ${sigWidth}px;
        border-radius: 4px;
        user-select: none;
        touch-action: none;
      `;
      signatureElement.classList.add('signature-element');

      setTimeout(() => { signatureElement.style.border = '1px solid transparent'; }, 3000);
      signatureElement.addEventListener('mouseenter', () => { signatureElement.style.border = '2px dashed #3b82f6'; });
      signatureElement.addEventListener('mouseleave', () => { signatureElement.style.border = '1px solid transparent'; });

      let aspectRatio = 1;

      if (sig.type === "draw") {
        const img = document.createElement('img');
        img.src = sig.data;
        img.style.cssText = "width: 100%; height: auto; display: block; pointer-events: none;";
        img.onload = () => { aspectRatio = img.naturalWidth / img.naturalHeight; };
        signatureElement.appendChild(img);
      } else {
        signatureElement.style.fontFamily = "cursive";
        signatureElement.style.fontSize = "18px";
        signatureElement.style.lineHeight = "35px";
        signatureElement.textContent = sig.data;
        signatureElement.style.color = '#000000';
        signatureElement.style.whiteSpace = 'nowrap';
      }

      // Resize handle (bottom-right corner, aspect-ratio locked)
      const resizeHandle = document.createElement('div');
      resizeHandle.style.cssText = `
        position: absolute; bottom: -4px; right: -4px;
        width: 10px; height: 10px; background: #3b82f6;
        border-radius: 50%; cursor: se-resize; z-index: 110;
        border: 2px solid white; opacity: 0; transition: opacity 0.2s;
      `;
      signatureElement.addEventListener('mouseenter', () => { resizeHandle.style.opacity = '1'; });
      signatureElement.addEventListener('mouseleave', () => { resizeHandle.style.opacity = '0'; });
      signatureElement.appendChild(resizeHandle);

      // Resize logic — aspect-ratio locked
      let isResizing = false;
      let resizeStartX = 0, resizeStartWidth = 0;
      const startResize = (ev: MouseEvent | TouchEvent) => {
        ev.preventDefault(); ev.stopPropagation();
        isResizing = true;
        resizeStartX = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
        resizeStartWidth = signatureElement.offsetWidth;
      };
      const moveResize = (ev: MouseEvent | TouchEvent) => {
        if (!isResizing) return; ev.preventDefault();
        const cx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
        const delta = cx - resizeStartX;
        const newWidth = Math.max(50, resizeStartWidth + delta);
        signatureElement.style.width = `${newWidth}px`;
        // height is auto via img width:100%, so aspect ratio is preserved
      };
      const endResize = () => { isResizing = false; };
      resizeHandle.addEventListener('mousedown', startResize);
      resizeHandle.addEventListener('touchstart', startResize, { passive: false });
      document.addEventListener('mousemove', moveResize);
      document.addEventListener('touchmove', moveResize, { passive: false });
      document.addEventListener('mouseup', endResize);
      document.addEventListener('touchend', endResize);

      // Drag with cross-page support
      let isDrag = false;
      let offX = 0, offY = 0;
      let currentParent = parentPage;

      const startDrag = (ev: MouseEvent | TouchEvent) => {
        if (isResizing) return;
        ev.preventDefault(); ev.stopPropagation();
        isDrag = true;
        const rect = signatureElement.getBoundingClientRect();
        const cx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
        const cy = 'touches' in ev ? ev.touches[0].clientY : ev.clientY;
        offX = cx - rect.left; offY = cy - rect.top;
        signatureElement.style.cursor = 'grabbing';
      };
      const moveDrag = (ev: MouseEvent | TouchEvent) => {
        if (!isDrag || isResizing) return; ev.preventDefault();
        const cx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX;
        const cy = 'touches' in ev ? ev.touches[0].clientY : ev.clientY;

        // Find which page the cursor is over
        const targetPage = getPageFromPoint(cx, cy);
        if (targetPage && targetPage !== currentParent) {
          // Move to new page
          currentParent.removeChild(signatureElement);
          targetPage.appendChild(signatureElement);
          currentParent = targetPage;
        }

        const pRect = currentParent.getBoundingClientRect();
        let newX = cx - pRect.left - offX;
        let newY = cy - pRect.top - offY;
        // Allow full movement within page bounds
        const sW = signatureElement.offsetWidth;
        const sH = signatureElement.offsetHeight;
        newX = Math.max(0, Math.min(newX, pRect.width - sW));
        newY = Math.max(0, Math.min(newY, pRect.height - sH));
        signatureElement.style.left = `${newX}px`;
        signatureElement.style.top = `${newY}px`;
      };
      const endDrag = () => { isDrag = false; signatureElement.style.cursor = 'move'; };

      signatureElement.addEventListener('mousedown', startDrag);
      signatureElement.addEventListener('touchstart', startDrag, { passive: false });
      document.addEventListener('mousemove', moveDrag);
      document.addEventListener('touchmove', moveDrag, { passive: false });
      document.addEventListener('mouseup', endDrag);
      document.addEventListener('touchend', endDrag);

      // Double-click to remove
      signatureElement.addEventListener('dblclick', () => {
        currentParent.removeChild(signatureElement);
        document.removeEventListener('mousemove', moveDrag);
        document.removeEventListener('touchmove', moveDrag);
        document.removeEventListener('mouseup', endDrag);
        document.removeEventListener('touchend', endDrag);
        document.removeEventListener('mousemove', moveResize);
        document.removeEventListener('touchmove', moveResize);
        document.removeEventListener('mouseup', endResize);
        document.removeEventListener('touchend', endResize);
        toast.success(tt("Signature removed"));
      });

      currentParent.appendChild(signatureElement);
      toast.success(tt("Signature placed! Double-tap to remove."));
    };

    const placeSignature = (e: MouseEvent | TouchEvent) => {
      if (!draggingSignature) return;
      e.preventDefault();
      e.stopPropagation();

      const clientX = 'touches' in e ? (e.changedTouches[0]?.clientX ?? 0) : e.clientX;
      const clientY = 'touches' in e ? (e.changedTouches[0]?.clientY ?? 0) : e.clientY;
      const targetPage = getPageFromPoint(clientX, clientY);
      const pageRect = targetPage.getBoundingClientRect();
      const x = clientX - pageRect.left;
      const y = clientY - pageRect.top;

      createSignatureElement(draggingSignature, targetPage, x, y);

      setDraggingSignature(null);
      setSignaturePreviewPosition(null);
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDraggingSignature(null);
        setSignaturePreviewPosition(null);
        toast.info(tt("Signature placement cancelled"));
      }
    };

    // Listen on container (all pages) instead of single page
    container.addEventListener('mousemove', handlePointerMove);
    container.addEventListener('touchmove', handlePointerMove as any, { passive: true });
    container.addEventListener('click', placeSignature as any);
    container.addEventListener('touchend', placeSignature as any);
    document.addEventListener('keydown', handleEscape);
    container.style.cursor = 'crosshair';

    return () => {
      container.removeEventListener('mousemove', handlePointerMove);
      container.removeEventListener('touchmove', handlePointerMove as any);
      container.removeEventListener('click', placeSignature as any);
      container.removeEventListener('touchend', placeSignature as any);
      document.removeEventListener('keydown', handleEscape);
      container.style.cursor = '';
    };
  }, [draggingSignature, isDarkMode]);

  const deleteSignature = (id: string) => {
    setSignatures(signatures.filter(sig => sig.id !== id));
    toast.success(tt("Signature removed!"));
  };
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    // Validate file size (max 20MB)
    if (file.size > 20 * 1024 * 1024) {
      toast.error(tt("File size must be less than 20MB"));
      return;
    }

    try {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) {
        toast.error(tt("Please sign in to upload files"));
        return;
      }
      toast.info(tt("Uploading..."));
      const fileName = `${Date.now()}_${file.name.replace(/[^\w.\-]/g, "_")}`;
      const filePath = `${user.id}/${fileName}`;
      const {
        error: uploadError
      } = await supabase.storage.from('feed-media').upload(filePath, file, { contentType: file.type || undefined });
      if (uploadError) {
        console.error("Upload error:", uploadError);
        throw new Error(uploadError.message);
      }
      const {
        data
      } = supabase.storage.from('feed-media').getPublicUrl(filePath);

      let img: HTMLElement;
      if (isImage) {
        img = document.createElement('img');
        (img as HTMLImageElement).src = data.publicUrl;
        img.style.objectFit = 'contain';
      } else if (isVideo) {
        img = document.createElement('video');
        (img as HTMLVideoElement).src = data.publicUrl;
        (img as HTMLVideoElement).controls = true;
      } else {
        img = document.createElement('a');
        (img as HTMLAnchorElement).href = data.publicUrl;
        (img as HTMLAnchorElement).target = '_blank';
        (img as HTMLAnchorElement).rel = 'noopener noreferrer';
        img.textContent = `Attachment: ${file.name}`;
      }
      img.style.maxWidth = '100%';
      img.style.width = 'auto';
      img.style.height = 'auto';
      img.style.display = 'block';
      img.style.margin = '10px 0';
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        range.insertNode(img);
        range.setStartAfter(img);
        range.setEndAfter(img);
        selection.removeAllRanges();
        selection.addRange(range);
      } else {
        editorRef.current?.appendChild(img);
      }
      toast.success(tt("Uploaded"));
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || tt("Upload failed"));
    }
  };
  const insertCalculatorResult = (value: string) => {
    if (editorRef.current) {
      editorRef.current.focus();
      document.execCommand('insertText', false, value);
      setShowCalculator(false);
    }
  };
  // Build content object for saving
  const buildSaveContent = () => {
    // For docx editable mode, don't save the full HTML pages (too large for DB)
    // Instead save a lightweight reference
    const hasDocxEditable = docxEditablePages.length > 0;
    return {
      html: editorRef.current?.innerHTML || documentContent || "",
      pages,
      font: selectedFont,
      size: selectedSize,
      darkMode: isDarkMode,
      currentPage,
      totalPages: pages.length,
      pageFormat,
      orientation,
      viewMode,
      // Persist the FULL uploaded-PDF images so the file can be restored
      // intact across reloads/crashes. (Previously these were truncated,
      // which is why uploaded files "failed to save".)
      viewModeImages: viewMode ? viewModeImages : [],
      editTextLayers: editTextLayers.length > 0 ? editTextLayers : undefined,
      editTextViewportSize: editTextViewportSize || undefined,
      overlayTextBoxes,
      uploadedFileType: uploadedFileType || undefined,
      docxEditableMode: hasDocxEditable || undefined,
    };
  };

  // Bridge: allow host pages (e.g. the Sign Studio) to pull the live editor content
  useEffect(() => {
    const handler = () => {
      const html =
        editorRef.current?.innerHTML ||
        documentContent ||
        (pages.length ? pages.map((p) => `<div class="page">${p}</div>`).join("\n") : "");
      window.dispatchEvent(
        new CustomEvent("lightpaper-content-response", {
          detail: { title: projectTitle, html },
        })
      );
    };
    window.addEventListener("lightpaper-request-content", handler);
    return () => window.removeEventListener("lightpaper-request-content", handler);
  }, [documentContent, pages, projectTitle]);



  // Quick save: overwrite existing or show dialog for new
  const handleQuickSave = async () => {
    if (currentProjectId) {
      try {
        setIsSaving(true);
        const content = buildSaveContent();
        const saved = await saveProject(projectTitle, "document", content, currentProjectId);
        if (!saved) return; // the save helper already showed the exact reason
        setLastSaved(new Date());
        // Log a manual save version entry
        if (editorRef.current) {
          await saveVersionToDatabase(editorRef.current.innerHTML, "manual", `Saved: ${projectTitle}`);
        }
        toast.success(tt("Document saved"));
      } catch (error: any) {
        toast.error(tt("Failed to save document{0}", String(error?.message ? `: ${error.message}` : "")));
      } finally {
        setIsSaving(false);
      }
    } else {
      setShowSaveDialog(true);
    }
  };

  // Save (overwrite or create new)
  const handleSaveToAccount = async () => {
    if (!projectTitle.trim()) {
      toast.error(tt("Please enter a document title"));
      return;
    }

    try {
      setIsSaving(true);
      const content = buildSaveContent();
      const result = await saveProject(projectTitle, "document", content, currentProjectId || undefined);
      if (result) {
        setCurrentProjectId(result.id);
        setLastSaved(new Date());
        setShowSaveDialog(false);

        // Clean up temporary versions on save
        try {
          const user = (await supabase.auth.getUser()).data.user;
          if (user) {
            await supabase.from('document_versions').delete().eq('user_id', user.id).eq('session_id', sessionId).eq('is_temporary', true);
            setVersions([]);
            setCurrentVersionIndex(-1);
          }
        } catch (error) {
          console.error('Error cleaning up versions:', error);
        }
        toast.success(tt("Document saved"));
      }
    } catch (error: any) {
      toast.error(tt("Failed to save document{0}", String(error?.message ? `: ${error.message}` : "")));
    } finally {
      setIsSaving(false);
    }
  };

  // Save as new file (creates a copy)
  const handleSaveAsNew = async () => {
    if (!projectTitle.trim()) {
      toast.error(tt("Please enter a document title"));
      return;
    }

    try {
      setIsSaving(true);
      const copyTitle = `Copy - ${projectTitle}`;
      const content = buildSaveContent();
      // Pass undefined as projectId to force creating a new record
      const result = await saveProject(copyTitle, "document", content, undefined);
      if (result) {
        setCurrentProjectId(result.id);
        setProjectTitle(copyTitle);
        setLastSaved(new Date());
        setShowSaveDialog(false);
        toast.success(tt("Saved as \"{0}\"", copyTitle));
      }
    } catch (error) {
      toast.error(tt("Failed to save copy"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadHTML = () => {
    try {
      const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${projectTitle || 'Document'}</title>
  <style>
    body { 
      font-family: ${selectedFont}; 
      font-size: ${selectedSize}pt; 
      margin: 2.54cm;
      ${isDarkMode ? 'background-color: #1a1a1a; color: #ffffff;' : 'background-color: #ffffff; color: #000000;'}
    }
    .page { 
      page-break-after: always; 
      margin-bottom: 2cm;
    }
    .page:last-child { 
      page-break-after: auto; 
    }
  </style>
</head>
<body>${pages.map((page, idx) => `<div class="page" data-page="${idx + 1}">${page}</div>`).join('\n')}</body>
</html>`;
      
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${projectTitle || 'Document'}.html`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(tt("HTML file downloaded"));
    } catch (error) {
      console.error('Download error:', error);
      toast.error(tt("Failed to download HTML file"));
    }
  };

  const handleDownloadDOCX = async () => {
    try {
      toast.loading(tt("Preparing Word document..."));
      
      // Create a simple text version of the document
      const textContent = pages.map((page, idx) => {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = page;
        return `Page ${idx + 1}\n\n${tempDiv.textContent || ''}\n\n`;
      }).join('\n---\n\n');
      
      // Create a blob with the text content
      const blob = new Blob([textContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${projectTitle || 'Document'}.txt`;
      link.click();
      URL.revokeObjectURL(url);
      
      toast.dismiss();
      toast.success(tt("Document downloaded as text file"));
    } catch (error) {
      console.error('Download error:', error);
      toast.dismiss();
      toast.error(tt("Failed to download document"));
    }
  };
  const handlePrint = async () => {
    try {
      toast.loading(tt("Preparing document for print..."));
      
      const pdf = new jsPDF(orientation === 'portrait' ? 'p' : 'l', 'mm', pageFormat);
      const pdfWidth = orientation === 'portrait' ? PAGE_FORMATS[pageFormat].width * 10 : PAGE_FORMATS[pageFormat].height * 10;
      const pdfHeight = orientation === 'portrait' ? PAGE_FORMATS[pageFormat].height * 10 : PAGE_FORMATS[pageFormat].width * 10;
      
      const pageElement = containerRef.current?.querySelector('.page') as HTMLElement;
      if (!pageElement) {
        toast.dismiss();
        toast.error(tt("No document found"));
        return;
      }
      
      // Temporarily remove zoom
      const originalTransform = pageElement.style.transform;
      pageElement.style.transform = 'none';
      
      if (viewMode && viewModeImages.length > 0) {
        const pageContainers = pageElement.querySelectorAll('[id^="page-"]');
        const targets = pageContainers.length > 0 ? Array.from(pageContainers) : [pageElement];
        
        for (let i = 0; i < targets.length; i++) {
          await new Promise(resolve => setTimeout(resolve, 100));
          const canvas = await html2canvas(targets[i] as HTMLElement, {
            scale: 2, useCORS: true, allowTaint: true, backgroundColor: '#ffffff', logging: false
          });
          const imgData = canvas.toDataURL('image/jpeg', 0.95);
          if (i > 0) pdf.addPage();
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
        }
      } else {
        // Edit mode: capture each page
        if (editorRef.current) {
          const updatedPages = [...pages];
          updatedPages[currentPage - 1] = editorRef.current.innerHTML;
          
          for (let i = 0; i < updatedPages.length; i++) {
            if (i !== currentPage - 1 && editorRef.current) {
              editorRef.current.innerHTML = updatedPages[i] || '<p>Empty page</p>';
            }
            await new Promise(resolve => setTimeout(resolve, 200));
            const canvas = await html2canvas(pageElement, {
              scale: 2, useCORS: true, allowTaint: true, backgroundColor: '#ffffff', logging: false
            });
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            if (i > 0) pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
          }
          
          // Restore original page
          if (editorRef.current) {
            editorRef.current.innerHTML = pages[currentPage - 1] || '';
          }
        }
      }
      
      pageElement.style.transform = originalTransform;
      
      const pdfBlob = pdf.output('blob');
      const pdfUrl = URL.createObjectURL(pdfBlob);
      window.open(pdfUrl, '_blank');
      
      toast.dismiss();
      toast.success(tt("Document ready for printing"));
    } catch (error) {
      console.error('Print error:', error);
      toast.dismiss();
      toast.error(tt("Failed to prepare document for printing"));
    }
  };

  const handleExportPDF = async () => {
    try {
      toast.loading(tt("Generating PDF..."));
      
      let pdf = new jsPDF(orientation === 'portrait' ? 'p' : 'l', 'mm', pageFormat);
      const pdfWidth = orientation === 'portrait' ? PAGE_FORMATS[pageFormat].width * 10 : PAGE_FORMATS[pageFormat].height * 10;
      const pdfHeight = orientation === 'portrait' ? PAGE_FORMATS[pageFormat].height * 10 : PAGE_FORMATS[pageFormat].width * 10;
      
      if (viewMode && viewModeImages.length > 0) {
        // VIEW MODE: Use original source images directly — no html2canvas needed.
        // Draw edits (text layers + overlay boxes) onto each image via Canvas 2D.
        
        for (let i = 0; i < viewModeImages.length; i++) {
          // Load the original page image
          const img = document.createElement('img');
          // Storage-hosted pages must be CORS-enabled or the export canvas taints.
          if (!viewModeImages[i].startsWith('data:')) img.crossOrigin = 'anonymous';
          img.src = viewModeImages[i];
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error(`Failed to load page image ${i + 1}`));
          });
          
          // Create canvas at image's native resolution (already high-res from pdfjs)
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          
          // Scale factor: how the image maps to CSS page dimensions
          const pageCssW = getPageDimensions().width * CM_TO_PX;
          const pageCssH = getPageDimensions().height * CM_TO_PX;
          const sX = canvas.width / pageCssW;
          const sY = canvas.height / pageCssH;
          
          // Draw edited text layers
          if (editTextLayers[i] && editTextLayers[i].length > 0) {
            const vpW = (editTextViewportSize?.width) || pageCssW;
            const sf = pageCssW / vpW;
            
            for (const item of editTextLayers[i]) {
              const drawX = (item.x * sf) * sX;
              const drawY = (item.y * sf) * sY;
              const drawW = (item.width * sf) * sX;
              const drawH = (item.height * sf) * sY;
              const drawFontSize = item.fontSize * sf * sX;
              
              if (item.backgroundColor && item.backgroundColor !== 'transparent') {
                ctx.fillStyle = item.backgroundColor;
                ctx.fillRect(drawX - sX, drawY - sY, drawW + 2 * sX, drawH + 2 * sY);
              }
              
              const fontStyle = item.fontStyle || 'normal';
              const fontWeight = item.fontWeight || 'normal';
              ctx.font = `${fontStyle} ${fontWeight} ${drawFontSize}px ${item.fontFamily}`;
              ctx.fillStyle = item.color;
              ctx.textBaseline = 'middle';

              if (item.isBlankPageEditor) {
                ctx.textBaseline = 'top';
                const lineHeight = drawFontSize * 1.4;
                const maxWidth = Math.max(drawFontSize, drawW);
                let lineY = drawY;
                const drawAlignedLine = (line: string) => {
                  const measured = ctx.measureText(line).width;
                  const textAlign = item.textAlign || 'left';
                  const lineX = textAlign === 'center' ? drawX + Math.max(0, (maxWidth - measured) / 2)
                    : textAlign === 'right' ? drawX + Math.max(0, maxWidth - measured)
                      : drawX;
                  ctx.fillText(line, lineX, lineY);
                };

                for (const paragraph of String(item.text || '').split('\n')) {
                  const words = paragraph.split(/\s+/).filter(Boolean);
                  let line = '';
                  for (const word of words.length ? words : ['']) {
                    const testLine = line ? `${line} ${word}` : word;
                    if (ctx.measureText(testLine).width > maxWidth && line) {
                      drawAlignedLine(line);
                      line = word;
                      lineY += lineHeight;
                      if (lineY > drawY + drawH) break;
                    } else {
                      line = testLine;
                    }
                  }
                  if (lineY <= drawY + drawH) drawAlignedLine(line);
                  lineY += lineHeight;
                  if (lineY > drawY + drawH) break;
                }
                continue;
              }
              
              if (item.letterSpacing) {
                let charX = drawX;
                const charY = drawY + drawH / 2;
                const ls = item.letterSpacing * sf * sX;
                for (const char of item.text) {
                  ctx.fillText(char, charX, charY);
                  charX += ctx.measureText(char).width + ls;
                }
              } else {
                ctx.fillText(item.text, drawX, drawY + drawH / 2);
              }
            }
          }
          
          // Draw overlay text boxes
          const pageHeight = pageCssH;
          for (const box of overlayTextBoxes) {
            const boxPageIndex = Math.floor(box.y / pageHeight);
            if (boxPageIndex !== i) continue;
            
            const localY = box.y - (i * pageHeight);
            const bx = box.x * sX;
            const by = localY * sY;
            const bw = box.width * sX;
            const bh = box.height * sY;
            
            if (box.backgroundColor && box.backgroundColor !== 'transparent') {
              ctx.fillStyle = box.backgroundColor;
              ctx.fillRect(bx, by, bw, bh);
            }
            
            if (box.text) {
              const fontSize = box.fontSize * sX;
              ctx.font = `${fontSize}px ${box.fontFamily}`;
              ctx.fillStyle = box.color;
              ctx.textBaseline = 'top';
              
              const words = box.text.split(' ');
              let line = '';
              let lineY = by + 4 * sY;
              const maxWidth = bw - 8 * sX;
              const lineHeight = fontSize * 1.2;
              
              for (const word of words) {
                const testLine = line ? `${line} ${word}` : word;
                if (ctx.measureText(testLine).width > maxWidth && line) {
                  ctx.fillText(line, bx + 4 * sX, lineY);
                  line = word;
                  lineY += lineHeight;
                  if (lineY > by + bh) break;
                } else {
                  line = testLine;
                }
              }
              if (line && lineY <= by + bh) {
                ctx.fillText(line, bx + 4 * sX, lineY);
              }
            }
          }
          
          const imgData = canvas.toDataURL('image/jpeg', 0.95);
          
          // Convert image pixel size to mm (at 72 DPI for PDF)
          const imgWidthMM = (canvas.width / 72) * 25.4;
          const imgHeightMM = (canvas.height / 72) * 25.4;
          
          if (i === 0) {
            pdf = new jsPDF({
              orientation: imgWidthMM > imgHeightMM ? 'landscape' : 'portrait',
              unit: 'mm',
              format: [imgWidthMM, imgHeightMM]
            });
          } else {
            pdf.addPage([imgWidthMM, imgHeightMM], imgWidthMM > imgHeightMM ? 'landscape' : 'portrait');
          }
          pdf.addImage(imgData, 'JPEG', 0, 0, imgWidthMM, imgHeightMM);
        }
        
      } else {
        // EDIT MODE: Capture the actual page element directly (includes signatures & overlays)
        const pageElement = containerRef.current?.querySelector('.page') as HTMLElement;
        if (!pageElement) {
          toast.dismiss();
          toast.error(tt("No document found"));
          return;
        }
        
        // Save current page content
        if (editorRef.current) {
          const currentContent = editorRef.current.innerHTML;
          const updatedPages = [...pages];
          updatedPages[currentPage - 1] = currentContent;
          
          // Temporarily remove zoom for accurate capture
          const originalTransform = pageElement.style.transform;
          pageElement.style.transform = 'none';
          
          for (let i = 0; i < updatedPages.length; i++) {
            // Navigate to each page to render it
            if (i !== currentPage - 1 && editorRef.current) {
              editorRef.current.innerHTML = updatedPages[i] || '<p>Empty page</p>';
            }
            
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const canvas = await html2canvas(pageElement, {
              scale: 2,
              useCORS: true,
              allowTaint: true,
              backgroundColor: '#ffffff',
              logging: false
            });
            
            const imgData = canvas.toDataURL('image/png');
            if (i > 0) pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
          }
          
          // Restore original page
          if (editorRef.current) {
            editorRef.current.innerHTML = updatedPages[currentPage - 1] || '';
          }
          pageElement.style.transform = originalTransform;
        }
      }
      
      pdf.save(`${projectTitle || 'Document'}.pdf`);
      toast.dismiss();
      toast.success(tt("PDF exported successfully!"));
    } catch (error) {
      console.error('Export PDF error:', error);
      toast.dismiss();
      toast.error(tt("Failed to export PDF"));
    }
  };

  // Helper function to get current page dimensions based on format and orientation
  // Page management functions
  const addPage = () => {
    // Handle uploaded PDF files (viewMode with images)
    if (viewMode && viewModeImages.length > 0) {
      // Create a blank white page image (data URL for a white rectangle matching page dimensions)
      const pageDims = getPageDimensions();
      const w = Math.round(pageDims.width * CM_TO_PX);
      const h = Math.round(pageDims.height * CM_TO_PX);
      const blankCanvas = document.createElement('canvas');
      blankCanvas.width = w;
      blankCanvas.height = h;
      const ctx = blankCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      const blankImage = blankCanvas.toDataURL('image/png');
      const newImages = [...viewModeImages, blankImage];
      const newTextLayers = [...editTextLayers];
      while (newTextLayers.length < viewModeImages.length) newTextLayers.push([]);
      newTextLayers.push([createBlankPdfTextItem()]);
      setViewModeImages(newImages);
      setEditTextLayers(newTextLayers);
      setEditTextViewportSize(prev => prev || { width: w, height: h });
      setEditMode(true);
      setTotalPages(newImages.length);
      setCurrentPage(newImages.length);
      // Scroll to new page
      setTimeout(() => {
        const newPageEl = document.getElementById(`page-${newImages.length}`);
        newPageEl?.scrollIntoView({ behavior: 'smooth' });
        const editable = newPageEl?.querySelector('.pdf-text-span') as HTMLElement | null;
        if (editable) {
          editable.focus();
          activeEditableRef.current = editable;
          const range = document.createRange();
          range.selectNodeContents(editable);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
          savedRangeRef.current = range.cloneRange();
        }
      }, 100);
      toast.success(tt("New editable PDF page added"));
      return;
    }
    
    // Handle uploaded DOCX files (editable pages)
    if (docxEditablePages.length > 0) {
      const blankHtml = `<div style="padding: 2cm; min-height: ${getPageDimensions().height}cm; font-family: inherit;"><p style="font-size: 12pt;"><br></p></div>`;
      const newPages = [...docxEditablePages, blankHtml];
      setDocxEditablePages(newPages);
      setTotalPages(newPages.length);
      setCurrentPage(newPages.length);
      if (!editMode) setEditMode(true);
      setTimeout(() => {
        const newPageEl = document.getElementById(`page-${newPages.length}`);
        newPageEl?.scrollIntoView({ behavior: 'smooth' });
        const editable = newPageEl?.querySelector('.docx-editable-page') as HTMLElement | null;
        if (editable) {
          editable.focus();
          activeEditableRef.current = editable;
          // Place caret inside
          const range = document.createRange();
          range.selectNodeContents(editable);
          range.collapse(false);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      }, 150);
      toast.success(tt("New page added"));
      return;
    }
    
    // Default: in-house document
    saveCurrentPageContent();
    
    const newPage = `<p style="font-size: 14pt; color: inherit;">New page...</p>`;
    const newPages = [...pages, newPage];
    setPages(newPages);
    setTotalPages(newPages.length);
    setCurrentPage(newPages.length);
    
    // Load new page into editor
    if (editorRef.current) {
      editorRef.current.innerHTML = newPage;
      setDocumentContent(newPage);
    }
    toast.success(tt("New page added"));
  };

  const deletePage = (pageNum: number) => {
    if (pages.length <= 1) {
      toast.error(tt("Cannot delete the last page"));
      return;
    }
    
    // Save current page first
    saveCurrentPageContent();
    
    const newPages = pages.filter((_, i) => i !== pageNum - 1);
    setPages(newPages);
    setTotalPages(newPages.length);
    
    // Determine which page to show after deletion
    const newCurrentPage = currentPage > newPages.length ? newPages.length : 
                           (pageNum <= currentPage ? Math.max(1, currentPage - 1) : currentPage);
    setCurrentPage(newCurrentPage);
    
    // Load the new current page content
    if (editorRef.current && newPages[newCurrentPage - 1]) {
      editorRef.current.innerHTML = newPages[newCurrentPage - 1];
      setDocumentContent(newPages[newCurrentPage - 1]);
    }
    
    toast.success(tt("Page {0} deleted", pageNum));
  };

  const duplicatePage = (pageNum: number) => {
    saveCurrentPageContent();
    
    const pageToDuplicate = pages[pageNum - 1];
    const newPages = [...pages];
    newPages.splice(pageNum, 0, pageToDuplicate);
    setPages(newPages);
    setTotalPages(newPages.length);
    
    // Navigate to the duplicated page (inserted after the original)
    const newPageNum = pageNum + 1;
    setCurrentPage(newPageNum);
    if (editorRef.current) {
      editorRef.current.innerHTML = pageToDuplicate;
      setDocumentContent(pageToDuplicate);
    }
    toast.success(tt("Page {0} duplicated as page {1}", pageNum, newPageNum));
  };

  const rotatePage = (pageNum: number) => {
    saveCurrentPageContent();
    
    // Wrap or unwrap the page content with a rotation container
    const newPages = [...pages];
    const content = newPages[pageNum - 1];
    
    // Check if already rotated by looking for our rotation wrapper
    const rotationMatch = content.match(/^<div data-rotation="(\d+)"[^>]*>([\s\S]*)<\/div>$/);
    let newRotation = 90;
    let innerContent = content;
    
    if (rotationMatch) {
      const currentRotation = parseInt(rotationMatch[1]);
      newRotation = (currentRotation + 90) % 360;
      innerContent = rotationMatch[2];
    }
    
    if (newRotation === 0) {
      // Remove rotation wrapper
      newPages[pageNum - 1] = innerContent;
    } else {
      // Apply rotation wrapper
      newPages[pageNum - 1] = `<div data-rotation="${newRotation}" style="transform: rotate(${newRotation}deg); transform-origin: center center; width: 100%; height: 100%;">${innerContent}</div>`;
    }
    
    setPages(newPages);
    
    // If viewing the rotated page, reload it
    if (currentPage === pageNum && editorRef.current) {
      editorRef.current.innerHTML = newPages[pageNum - 1];
      setDocumentContent(newPages[pageNum - 1]);
    }
    
    toast.success(tt("Page {0} rotated {1}°", pageNum, newRotation));
  };

  const movePage = (from: number, to: number) => {
    saveCurrentPageContent();
    
    // Helper to reorder any array by moving element from one index to another
    const reorderArray = <T,>(arr: T[], fromIdx: number, toIdx: number): T[] => {
      const newArr = [...arr];
      const [moved] = newArr.splice(fromIdx, 1);
      newArr.splice(toIdx, 0, moved);
      return newArr;
    };

    const fromIdx = from - 1;
    const toIdx = to - 1;

    // Reorder native pages
    const newPages = reorderArray(pages, fromIdx, toIdx);
    setPages(newPages);

    // Reorder view mode images (PDF/DOCX rendered pages)
    if (viewModeImages.length > 0) {
      setViewModeImages(reorderArray(viewModeImages, fromIdx, toIdx));
    }

    // Reorder edit text layers (PDF hybrid edit spans)
    if (editTextLayers.length > 0) {
      setEditTextLayers(reorderArray(editTextLayers, fromIdx, toIdx));
    }

    // Reorder DOCX editable pages
    if (docxEditablePages.length > 0) {
      setDocxEditablePages(reorderArray(docxEditablePages, fromIdx, toIdx));
    }
    
    // Update current page to follow the moved page
    if (currentPage === from) {
      setCurrentPage(to);
      setVisiblePage(to);
    } else if (from < to && currentPage > from && currentPage <= to) {
      setCurrentPage(currentPage - 1);
      setVisiblePage(currentPage - 1);
    } else if (from > to && currentPage >= to && currentPage < from) {
      setCurrentPage(currentPage + 1);
      setVisiblePage(currentPage + 1);
    }
    
    // Reload the editor with the current page's content after move
    const newCurrentPage = currentPage === from ? to : currentPage;
    if (editorRef.current && newPages[newCurrentPage - 1]) {
      editorRef.current.innerHTML = newPages[newCurrentPage - 1];
      setDocumentContent(newPages[newCurrentPage - 1]);
    }
    
    toast.success(tt("Page moved from position {0} to {1}", from, to));
  };

  const getPageDimensions = () => {
    const format = PAGE_FORMATS[pageFormat];
    const width = orientation === "portrait" ? format.width : format.height;
    const height = orientation === "portrait" ? format.height : format.width;
    return { width, height };
  };

  /**
   * Shrink the page stack with CSS `zoom` so the sheet fits the viewport width.
   * `zoom` (unlike `transform: scale`) also shrinks the layout box, which is what
   * prevents the sheet from being clipped/off-centered on narrow screens.
   */
  const fitToWidth = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const available = wrapper.clientWidth - 16;
    if (available <= 0) return;
    const pageWidthPx = getPageDimensions().width * CM_TO_PX;
    const next = Math.max(0.2, Math.min(1, available / pageWidthPx));
    setZoomLevel(1);
    setFitZoom(Number(next.toFixed(3)));
  }, [pageFormat, orientation]);

  // Auto fit-to-width on mobile until the user zooms manually
  useEffect(() => {
    const isSmall = () => window.innerWidth < 768;
    const apply = () => {
      if (isSmall()) {
        if (!userZoomedRef.current) fitToWidth();
      } else {
        setFitZoom(1);
      }
    };
    apply();
    const t = window.setTimeout(apply, 300);
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, [fitToWidth]);



  const createBlankPdfTextItem = () => {
    const pageDims = getPageDimensions();
    const pageCssW = pageDims.width * CM_TO_PX;
    const pageCssH = pageDims.height * CM_TO_PX;
    const viewport = editTextViewportSize || { width: pageCssW, height: pageCssH };
    const scaleFactor = pageCssW / viewport.width;
    const marginCss = Math.min(MARGIN_CM * CM_TO_PX, pageCssW * 0.14);
    const fontCssSize = Number(selectedSize) || 14;

    return {
      text: 'Start typing...',
      x: marginCss / scaleFactor,
      y: marginCss / scaleFactor,
      width: Math.max(120, pageCssW - marginCss * 2) / scaleFactor,
      height: Math.max(240, pageCssH - marginCss * 2) / scaleFactor,
      fontSize: fontCssSize / scaleFactor,
      fontFamily: selectedFont,
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: selectedTextColor,
      backgroundColor: 'transparent',
      isBlankPageEditor: true,
      textAlign: 'left',
    };
  };

  const updatePdfTextLayerItem = (pageIndex: number, textIndex: number, updates: Record<string, unknown>) => {
    setEditTextLayers(prev => {
      const next = prev.map(page => [...page]);
      if (!next[pageIndex]?.[textIndex]) return prev;
      next[pageIndex][textIndex] = { ...next[pageIndex][textIndex], ...updates };
      return next;
    });
  };

  const savePdfTextSpanEdit = (target: HTMLElement, pageIndex: number, textIndex: number) => {
    const text = target.innerText || '';
    const computed = window.getComputedStyle(target);
    const pageCssW = getPageDimensions().width * CM_TO_PX;
    const viewportWidth = editTextViewportSize?.width || pageCssW;
    const scaleFactor = pageCssW / viewportWidth;
    const fontSize = parseFloat(computed.fontSize || `${selectedSize}px`) / scaleFactor;

    // Measure rendered height so spans below can be reflowed and stay aligned.
    const originalHeightCss = (editTextLayers[pageIndex]?.[textIndex]?.height || 0) * scaleFactor;
    const measuredCssHeight = target.scrollHeight;
    const extraCssHeight = Math.max(0, measuredCssHeight - originalHeightCss);
    const extraHeight = scaleFactor > 0 ? extraCssHeight / scaleFactor : 0;

    updatePdfTextLayerItem(pageIndex, textIndex, {
      text,
      fontFamily: computed.fontFamily || selectedFont,
      fontSize: Number.isFinite(fontSize) ? fontSize : Number(selectedSize) || 14,
      fontWeight: computed.fontWeight === '700' ? 'bold' : computed.fontWeight,
      fontStyle: computed.fontStyle || 'normal',
      color: computed.color || selectedTextColor,
      extraHeight,
    });
  };

  // Text box management functions — click-to-place mode
  const addTextBox = () => {
    setPlacingTextBox(true);
    toast.info(tt("Click on the document to place the text box"));
  };

  // Handle text box placement via click on document
  useEffect(() => {
    if (!placingTextBox || !containerRef.current) return;
    const container = containerRef.current;
    const pages = Array.from(container.querySelectorAll('.page')) as HTMLElement[];

    const getPageFromPoint = (cx: number, cy: number) => {
      for (const page of pages) {
        const rect = page.getBoundingClientRect();
        if (cy >= rect.top && cy <= rect.bottom && cx >= rect.left && cx <= rect.right) return page;
      }
      return pages[0] || null;
    };

    // Show crosshair cursor
    container.style.cursor = 'crosshair';

    const handleClick = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const page = getPageFromPoint(e.clientX, e.clientY);
      if (!page) return;
      const pageRect = page.getBoundingClientRect();
      const pageIndex = pages.indexOf(page);
      const pageHeight = getPageDimensions().height * CM_TO_PX;
      const clickX = (e.clientX - pageRect.left) / zoomLevel;
      const clickY = (e.clientY - pageRect.top) / zoomLevel + (pageIndex * pageHeight);
      const boxW = 200;
      const boxH = 100;
      const newBox: OverlayTextBoxData = {
        id: `textbox_${Date.now()}`,
        x: Math.max(0, clickX - boxW / 2),
        y: Math.max(0, clickY - boxH / 2),
        width: boxW,
        height: boxH,
        text: "",
        fontSize: 14,
        fontFamily: "Arial",
        color: "#000000",
        backgroundColor: "transparent",
        borderVisible: false
      };
      setOverlayTextBoxes(prev => [...prev, newBox]);
      setPlacingTextBox(false);
      toast.success(tt("Text box placed"));
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlacingTextBox(false);
        toast.info(tt("Text box placement cancelled"));
      }
    };

    container.addEventListener('click', handleClick, true);
    document.addEventListener('keydown', handleEscape);
    return () => {
      container.removeEventListener('click', handleClick, true);
      document.removeEventListener('keydown', handleEscape);
      container.style.cursor = '';
    };
  }, [placingTextBox, zoomLevel]);

  const updateTextBox = (id: string, updates: Partial<Omit<OverlayTextBoxData, 'id'>>) => {
    setOverlayTextBoxes(boxes => {
      const target = boxes.find(b => b.id === id);
      if (!target) return boxes;
      const pageH = getPageDimensions().height * CM_TO_PX;
      const pageW = getPageDimensions().width * CM_TO_PX;
      const marginPx = MARGIN_CM * CM_TO_PX;

      // Apply updates to target. Height is NOT clamped — pressing Enter must always
      // produce a new empty line and the document grows to fit.
      const next: OverlayTextBoxData = { ...target, ...updates };
      const pageIndex = Math.floor(target.y / pageH);
      const pageTop = pageIndex * pageH;
      if (updates.height !== undefined) {
        next.height = Math.max(24, next.height);
      }
      // Width still clamped to right margin
      if (updates.width !== undefined) {
        next.width = Math.max(60, Math.min(next.width, pageW - marginPx - next.x));
      }

      const heightDelta = next.height - target.height;

      // Determine total available document height; if this box now overflows
      // past the last page, auto-add a new page so the file "moves down to fit".
      const totalPagesCount = viewMode && viewModeImages.length > 0
        ? viewModeImages.length
        : Math.max(pages.length, 1);
      const documentBottom = totalPagesCount * pageH - marginPx;
      if (next.y + next.height > documentBottom) {
        setTimeout(() => addPage(), 0);
      }

      return boxes.map(b => {
        if (b.id === id) return next;
        // Push other boxes that sit below the target downward (across pages)
        if (heightDelta > 0 && b.y >= target.y + target.height) {
          return { ...b, y: b.y + heightDelta };
        }
        return b;
      });
    });
  };

  const deleteTextBox = (id: string) => {
    setOverlayTextBoxes(boxes => boxes.filter(box => box.id !== id));
    toast.success(tt("Text box deleted"));
  };

  // Color picker function
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Color picker logic
    if (isColorPickerActive && editorRef.current && selectedTextBoxId) {
      const target = e.target as HTMLElement;
      const computedStyle = window.getComputedStyle(target);
      const bgColor = computedStyle.backgroundColor;
      updateTextBox(selectedTextBoxId, { backgroundColor: bgColor });
      toast.success(tt("Color picked: {0}", bgColor));
      setIsColorPickerActive(false);
      setSelectedTextBoxId(null);
      return;
    }

    // Genius popup disabled — Genius is available from the floating chat bubble instead.

  };
  
  const applyAIContent = (html: string, mode: ApplyMode) => {
    const editor = editorRef.current;
    if (!editor || viewMode) { toast.error(tt("Switch to edit mode to insert Genius content")); return; }
    const clean = DOMPurify.sanitize(html);
    if (mode === "replace") {
      editor.innerHTML = clean;
    } else if (mode === "append") {
      editor.innerHTML += clean;
    } else {
      const range = savedRangeRef.current;
      if (range && editor.contains(range.commonAncestorContainer)) {
        if (mode === "selection") range.deleteContents();
        else range.collapse(false);
        const frag = range.createContextualFragment(clean);
        range.insertNode(frag);
      } else {
        editor.innerHTML += clean;
      }
    }
    setDocumentContent(editor.innerHTML);
    setPages(prev => { const np = [...prev]; np[currentPage - 1] = editor.innerHTML; return np; });
    setTimeout(() => checkAndHandleOverflow(), 50);
    toast.success(tt("Genius content added to the document"));
  };

  const getAIDocument = () => {
    const range = savedRangeRef.current;
    const editor = editorRef.current;
    const selection = range && editor && editor.contains(range.commonAncestorContainer) ? range.toString() : "";
    const allText = pages.length > 1
      ? pages.map(p => { const d = document.createElement("div"); d.innerHTML = p || ""; return d.innerText || d.textContent || ""; }).join("\n\n")
      : (editor?.innerText || "");
    return { title: projectTitle || "Untitled", text: allText, selection };
  };

  return (
    <div className="relative flex h-full min-h-0">
    <LightPaperAISidebar docKey={currentProjectId || "draft"} getDocument={getAIDocument} onApply={applyAIContent} />
    <div className="flex flex-col h-full min-h-0 flex-1 min-w-0">
      {/* Desktop Toolbar */}
      <div className="hidden md:block border-b bg-background no-print desktop-toolbar shrink-0 relative z-40" onMouseDown={(e) => { const t = e.target as HTMLElement; if (!t.closest('input, textarea, [contenteditable="true"], [role="combobox"]')) e.preventDefault(); }}>
      <CollapsibleToolbar>
        <div className="flex items-center gap-0.5 flex-nowrap pr-4">
            {workspaceTools && (
              <div className="flex items-center gap-0.5 border-r pr-1 mr-1 shrink-0">
                {workspaceTools}
              </div>
            )}
            {/* Font Controls */}
            <Select value={selectedFont} onValueChange={font => {
            setSelectedFont(font);
            if (editorRef.current) editorRef.current.style.fontFamily = font;
            // Restore selection that was lost when the Select stole focus.
            restoreSelection();
            const target = getActiveEditable();
            const sel = window.getSelection();
            if (target && sel && sel.rangeCount > 0 && target.contains(sel.getRangeAt(0).commonAncestorContainer) && !sel.isCollapsed) {
              const range = sel.getRangeAt(0);
              const span = document.createElement('span');
              span.style.fontFamily = font;
              try {
                span.appendChild(range.extractContents());
                range.insertNode(span);
                sel.removeAllRanges();
                const r = document.createRange();
                r.selectNodeContents(span);
                sel.addRange(r);
                savedRangeRef.current = r.cloneRange();
              } catch (error) { console.warn('Could not apply font to selection', error); }
            }
            if (target?.classList.contains('pdf-text-span')) {
              const pageIndex = Number(target.dataset.pageIndex);
              const textIndex = Number(target.dataset.textIndex);
              if (Number.isFinite(pageIndex) && Number.isFinite(textIndex)) {
                target.style.fontFamily = font;
                updatePdfTextLayerItem(pageIndex, textIndex, { fontFamily: font, text: target.innerText || '' });
              }
            }
          }}>
              <SelectTrigger className="w-28 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background z-50">
                {FONTS.map(font => <SelectItem key={font} value={font} style={{
                fontFamily: font
              }}>
                    {font}
                  </SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={selectedSize} onValueChange={size => {
            setSelectedSize(size);
            if (editorRef.current) editorRef.current.style.fontSize = `${size}px`;
            // Restore selection that was lost when the Select stole focus.
            restoreSelection();
            const target = getActiveEditable();
            const sel = window.getSelection();
            if (target && sel && sel.rangeCount > 0 && target.contains(sel.getRangeAt(0).commonAncestorContainer) && !sel.isCollapsed) {
              const range = sel.getRangeAt(0);
              const span = document.createElement('span');
              span.style.fontSize = `${size}px`;
              try {
                span.appendChild(range.extractContents());
                range.insertNode(span);
                sel.removeAllRanges();
                const r = document.createRange();
                r.selectNodeContents(span);
                sel.addRange(r);
                savedRangeRef.current = r.cloneRange();
              } catch (error) { console.warn('Could not apply size to selection', error); }
            }
            if (target?.classList.contains('pdf-text-span')) {
              const pageIndex = Number(target.dataset.pageIndex);
              const textIndex = Number(target.dataset.textIndex);
              if (Number.isFinite(pageIndex) && Number.isFinite(textIndex)) {
                const pageCssW = getPageDimensions().width * CM_TO_PX;
                const viewportWidth = editTextViewportSize?.width || pageCssW;
                const scaleFactor = pageCssW / viewportWidth;
                target.style.fontSize = `${size}px`;
                target.style.lineHeight = `${Math.max(Number(size) * 1.6, Number(size) + 8)}px`;
                updatePdfTextLayerItem(pageIndex, textIndex, {
                  fontSize: (Number(size) || 14) / scaleFactor,
                  height: Math.max(Number(size) * 1.6, Number(size) + 8) / scaleFactor,
                  text: target.innerText || '',
                });
              }
            }
          }}>
              <SelectTrigger className="w-16 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background z-50">
                {FONT_SIZES.map(size => <SelectItem key={size} value={size}>{size}</SelectItem>)}
              </SelectContent>
            </Select>

            {/* Text Color & Highlight - next to font size */}
            <div className="flex gap-0.5 border-l pl-1">
              {/* Text Color Picker */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title={tt("Text Color")}>
                    <div className="relative">
                      <Palette className="h-4 w-4" />
                      <div 
                        className="absolute bottom-0 left-0 right-0 h-1 rounded-full"
                        style={{ backgroundColor: selectedTextColor }}
                      />
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-48">
                  <div className="grid grid-cols-5 gap-2 p-2">
                    {TEXT_COLORS.map(color => (
                      <button
                        key={color}
                        className="w-7 h-7 rounded border-2 border-border hover:scale-110 transition-transform"
                        style={{ backgroundColor: color }}
                        onClick={() => {
                          setSelectedTextColor(color);
                          execCommand("foreColor", color);
                        }}
                        title={color}
                      />
                    ))}
                  </div>
                  <div className="border-t px-2 py-2 flex items-center gap-2">
                    <label htmlFor="custom-text-color" className="text-xs text-muted-foreground flex-1 cursor-pointer">
                      {tt("Custom color")}
                    </label>
                    <div
                      className="relative w-7 h-7 rounded border-2 border-border overflow-hidden"
                      style={{
                        background:
                          'conic-gradient(from 0deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                      }}
                    >
                      <input
                        id="custom-text-color"
                        type="color"
                        value={selectedTextColor}
                        onChange={(e) => {
                          setSelectedTextColor(e.target.value);
                          execCommand("foreColor", e.target.value);
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        title={tt("Pick any color")}
                      />
                    </div>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              {/* Highlight */}
              <Select value={selectedHighlight} onValueChange={activateHighlighter}>
                <SelectTrigger className={`w-10 h-8 text-xs p-0 justify-center ${isHighlighterActive ? 'bg-primary/20 border-primary' : ''}`}>
                  <Highlighter className="h-4 w-4" />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  {HIGHLIGHT_COLORS.map(color => (
                    <SelectItem key={color} value={color}>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border" style={{ backgroundColor: color }} />
                        {color === "transparent" ? tt("None") : color}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Text Formatting */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => execCommand("bold")} title={tt("Bold (Ctrl+B)")}>
                <Bold className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => execCommand("italic")} title={tt("Italic (Ctrl+I)")}>
                <Italic className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => execCommand("underline")} title={tt("Underline (Ctrl+U)")}>
                <Underline className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => execCommand("strikeThrough")} title={tt("Strikethrough")}>
                <Strikethrough className="h-4 w-4" />
              </Button>
            </div>

            {/* Alignment & Lists */}
            <div className="flex gap-0.5 border-l pl-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title={tt("Alignment & lists")}>
                    <AlignLeft className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-0 w-auto p-1">
                  <DropdownMenuItem onClick={() => execCommand("justifyLeft")} className="gap-2 px-2 py-1.5">
                    <AlignLeft className="h-4 w-4" /> {tt("Left")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => execCommand("justifyCenter")} className="gap-2 px-2 py-1.5">
                    <AlignCenter className="h-4 w-4" /> {tt("Center")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => execCommand("justifyRight")} className="gap-2 px-2 py-1.5">
                    <AlignRight className="h-4 w-4" /> {tt("Right")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => execCommand("justifyFull")} className="gap-2 px-2 py-1.5">
                    <AlignJustify className="h-4 w-4" /> {tt("Justify")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => execCommand("insertUnorderedList")} className="gap-2 px-2 py-1.5">
                    <List className="h-4 w-4" /> {tt("Bullet list")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => execCommand("insertOrderedList")} className="gap-2 px-2 py-1.5">
                    <ListOrdered className="h-4 w-4" /> {tt("Numbered list")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Version History Navigation */}
            {versions.length > 0 && (
              <div className="flex gap-0.5 border-l pl-1 items-center">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 w-8 p-0" 
                  onClick={goToPreviousVersion}
                  disabled={currentVersionIndex <= 0}
                  title={tt("Previous Version")}
                >
                  <Undo className="h-4 w-4" />
                </Button>
                <span className="text-xs text-muted-foreground px-1 whitespace-nowrap">
                  {currentVersionIndex + 1}/{versions.length}
                </span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 w-8 p-0" 
                  onClick={goToNextVersion}
                  disabled={currentVersionIndex >= versions.length - 1}
                  title={tt("Next Version")}
                >
                  <Redo className="h-4 w-4" />
                </Button>
              </div>
            )}
            
            
            {/* Upload (+) */}
            <div className="flex gap-0.5 border-l pl-1">
              <input ref={fileInputRef} type="file" accept="image/*,video/*" onChange={handleImageUpload} className="hidden" />
              <input id="lp-any-file-input" type="file" accept="*/*" onChange={handleImageUpload} className="hidden" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title={tt("Upload")}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44 p-1">
                  <DropdownMenuItem onClick={() => (document.getElementById("lp-any-file-input") as HTMLInputElement | null)?.click()} className="gap-2 px-2 py-1.5">
                    <Upload className="h-4 w-4" /> {tt("Upload file")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => fileInputRef.current?.click()} className="gap-2 px-2 py-1.5">
                    <Image className="h-4 w-4" /> {tt("Upload media")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setShowUploadDialog(true)} className="gap-2 px-2 py-1.5">
                    <FileText className="h-4 w-4" /> {tt("Import document")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Calculator */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setShowCalculator(true)} title={tt("Calculator")}>
                <Calculator className="h-4 w-4" />
              </Button>
            </div>

            {/* Read Aloud */}
            <div className="flex gap-0.5 border-l pl-1">

              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setShowTextReader(true)} title={tt("Read Aloud")}>
                <Volume2 className="h-4 w-4" />
              </Button>
            </div>

            {/* View Mode */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button 
                variant={editMode ? "secondary" : "ghost"}
                size="sm" 
                className="h-8 px-2 text-xs gap-1" 
                onClick={async () => {
                  console.log('[Edit Toggle] viewMode:', viewMode, 'editMode:', editMode, 'uploadedFileType:', uploadedFileType, 'originalFile:', !!originalFile, 'editTextLayers:', editTextLayers.length, 'docxEditablePages:', docxEditablePages.length);
                  if (docxEditablePages.length > 0) {
                    // DOCX Editable Mode: toggle between edit and view
                    if (editMode && originalFile) {
                      // Switch to View Mode: re-parse as images
                      toast.info(tt("Switching to View Mode..."));
                      try {
                        const result = await parseDocumentAsImages(originalFile);
                        if (result.images && result.images.length > 0) {
                          setDocxEditablePages([]);
                          setDocxEditableStyles('');
                          setViewMode(true);
                          setViewModeImages(result.images);
                          setEditMode(false);
                          setEditTextLayers([]);
                          setTotalPages(result.images.length);
                          toast.success(tt("View Mode loaded"));
                        }
                      } catch (err) {
                        console.error('Failed to switch to view mode:', err);
                        toast.error(tt("Failed to switch mode"));
                      }
                    } else {
                      setEditMode(true);
                    }
                  } else if (viewMode && viewModeImages.length > 0) {
                    // View mode with images - check if DOCX to allow editable switch
                    if (!editMode && uploadedFileType === 'docx' && originalFile) {
                      // Switch to DOCX Editable Mode
                      toast.info(tt("Switching to Edit Mode..."));
                      try {
                        const result = await parseDocumentForEditing(originalFile);
                        if (result.editablePages && result.editablePages.length > 0) {
                          setViewMode(false);
                          setViewModeImages([]);
                          setDocxEditablePages(result.editablePages);
                          setDocxEditableStyles(result.pages?.[0] || '');
                          setEditMode(true);
                          setEditTextLayers([]);
                          setTotalPages(result.editablePages.length);
                          toast.success(tt("Edit Mode loaded"));
                        }
                      } catch (err) {
                        console.error('Failed to switch to edit mode:', err);
                        toast.error(tt("Failed to switch mode"));
                      }
                    } else if (!editMode && uploadedFileType === 'pdf' && originalFile) {
                      // PDF: switch from View to Edit — re-parse into Word-compatible flowing text
                      toast.info(tt("Preparing editable document..."));
                      try {
                        const result = await parseDocumentForEditing(originalFile);
                        if (result.html && result.html.trim()) {
                          setViewMode(false);
                          setViewModeImages([]);
                          setEditTextLayers([]);
                          setEditTextViewportSize(null);
                          if (result.metadata?.detectedFormat && result.metadata.detectedFormat in PAGE_FORMATS) {
                            setPageFormat(result.metadata.detectedFormat as PageFormat);
                          }
                          setDocumentContent(result.html);
                          if (editorRef.current) {
                            editorRef.current.innerHTML = result.html;
                            editorRef.current.contentEditable = 'true';
                            requestAnimationFrame(() =>
                              editorRef.current?.dispatchEvent(new Event('input', { bubbles: true }))
                            );
                          }
                          setEditMode(true);
                          toast.success(tt("Edit mode ready"));
                        } else {
                          setEditMode(true);
                          toast.info(tt("Edit mode enabled — use Text Box tool to annotate"));
                        }
                      } catch (err) {
                        console.error('Failed to prepare editable document:', err);
                        setEditMode(true);
                        toast.info(tt("Edit mode enabled — use Text Box tool to annotate"));
                      }
                    } else if (!editMode && uploadedFileType === 'pdf' && editTextLayers.length > 0) {
                      // PDF: text layers already loaded (from initial upload or restore) — just toggle
                      console.log('[Edit Toggle] PDF text layers already loaded, toggling editMode on');
                      setEditMode(true);
                      toast.success(tt("Edit mode ready — click text to edit"));
                    } else {
                      // Toggle overlay edit mode for PDF (hybrid approach)
                      setEditMode(!editMode);
                      if (!editMode && editTextLayers.length === 0) {
                        toast.info(tt("Edit mode enabled — use Text Box tool to annotate"));
                      }
                    }
                  } else {
                    const newEditMode = !editMode;
                    setEditMode(newEditMode);
                    if (editorRef.current) {
                      editorRef.current.contentEditable = String(newEditMode);
                      editorRef.current.style.cursor = newEditMode ? 'text' : 'default';
                    }
                  }
                }}
                title={editMode ? tt("Switch to View Mode") : tt("Switch to Edit Mode")}
              >
                {editMode ? <><Eye className="h-4 w-4" /> {tt("View")}</> : <><Edit3 className="h-4 w-4" /> {tt("Edit")}</>}
              </Button>
              {viewMode && (
                <>
                  <Button 
                    variant="ghost"
                    size="sm" 
                    className="h-8 w-8 p-0" 
                    onClick={addTextBox}
                    title={tt("Add Text Box")}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant={isColorPickerActive ? "secondary" : "ghost"}
                    size="sm" 
                    className="h-8 w-8 p-0" 
                    onClick={() => setIsColorPickerActive(!isColorPickerActive)}
                    title={tt("Color Picker (click element to pick color)")}
                  >
                    <Pipette className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>

            {/* Search */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setShowSearchDialog(true)} title={tt("Find (Ctrl+F)")}>
                <Search className="h-4 w-4" />
              </Button>
            </div>

            {/* Keyboard Shortcuts */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setShowShortcutsDialog(true)} title={tt("Keyboard Shortcuts (Ctrl+/)")}>
                <Keyboard className="h-4 w-4" />
              </Button>
            </div>

            {/* Collaboration - Comments */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button 
                variant={showComments ? "secondary" : "ghost"} 
                size="sm" 
                className="h-8 w-8 p-0" 
                onClick={() => setShowComments(!showComments)} 
                title={tt("Toggle Comments")}
              >
                <MessageSquare className="h-4 w-4" />
              </Button>
            </div>

            {/* Pages Panel */}
            <div className="flex gap-0.5 border-l pl-1">
              <Button 
                variant={showPagePanel ? "secondary" : "ghost"} 
                size="sm" 
                className="h-8 w-8 p-0" 
                onClick={() => setShowPagePanel(!showPagePanel)} 
                title={tt("Toggle Pages Panel")}
              >
                <FileText className="h-4 w-4" />
              </Button>
              <Button 
                variant={showVersionHistory ? "secondary" : "ghost"} 
                size="sm" 
                className="h-8 w-8 p-0" 
                onClick={() => setShowVersionHistory(true)} 
                title={tt("Version History (Time Machine)")}
              >
                <HistoryIcon className="h-4 w-4" />
              </Button>
              <Button 
                variant={showTaskRegistry ? "secondary" : "ghost"} 
                size="sm" 
                className="h-8 w-8 p-0" 
                onClick={() => setShowTaskRegistry(true)} 
                title={tt("AI Task Log")}
              >
                <BookOpen className="h-4 w-4" />
              </Button>
            </div>

            {/* Spacer */}
            <div className="ml-auto" />
          </div>
        </CollapsibleToolbar>
      </div>

      {/* Mobile Toolbar */}
      <div className="md:hidden p-1 border-b bg-background shrink-0 no-print mobile-toolbar">
        {workspaceTools && (
          <div className="flex items-center gap-0.5 border-b pb-1 mb-1 overflow-x-auto">
            {workspaceTools}
          </div>
        )}
        <MobileToolbar
          groups={[
            {
              label: "View",
              actions: [
                { icon: ZoomOut, label: "Zoom out", onClick: () => { userZoomedRef.current = true; setZoomLevel(z => Math.max(0.25, z - 0.1)); }, priority: "high" },
                { icon: ZoomIn, label: "Zoom in", onClick: () => { userZoomedRef.current = true; setZoomLevel(z => Math.min(3, z + 0.1)); }, priority: "high" },

                { icon: Maximize2, label: "Fit width", onClick: () => fitToWidth(), priority: "high" },
                { icon: Save, label: "Save", onClick: () => handleQuickSave(), priority: "high" },
                { icon: FileText, label: "Pages panel", onClick: () => setShowPagePanel(!showPagePanel), priority: "medium" },
                { icon: HistoryIcon, label: "History", onClick: () => setShowVersionHistory(true), priority: "medium" },
                { icon: BookOpen, label: "AI log", onClick: () => setShowTaskRegistry(true), priority: "low" },
                { icon: MessageSquare, label: "Comments", onClick: () => setShowComments(!showComments), priority: "medium" },
              ]
            },
            {

              label: "Format",
              actions: [
                { icon: Bold, label: "Bold", onClick: () => execCommand("bold"), priority: "high" },
                { icon: Italic, label: "Italic", onClick: () => execCommand("italic"), priority: "high" },
                { icon: Underline, label: "Underline", onClick: () => execCommand("underline"), priority: "medium" },
                { icon: Strikethrough, label: "Strikethrough", onClick: () => execCommand("strikeThrough"), priority: "low" },
                { icon: Palette, label: "Text Color", onClick: () => {
                  // Cycle through common colors
                  const currentIndex = TEXT_COLORS.indexOf(selectedTextColor);
                  const nextColor = TEXT_COLORS[(currentIndex + 1) % TEXT_COLORS.length];
                  setSelectedTextColor(nextColor);
                  execCommand("foreColor", nextColor);
                }, priority: "medium" },
                { icon: Undo, label: "Undo", onClick: () => execCommand("undo"), priority: "high" },
                { icon: Redo, label: "Redo", onClick: () => execCommand("redo"), priority: "high" },
              ]
            },
            {
              label: "Align",
              actions: [
                { icon: AlignLeft, label: "Left", onClick: () => execCommand("justifyLeft"), priority: "medium" },
                { icon: AlignCenter, label: "Center", onClick: () => execCommand("justifyCenter"), priority: "medium" },
                { icon: AlignRight, label: "Right", onClick: () => execCommand("justifyRight"), priority: "medium" },
                { icon: AlignJustify, label: "Justify", onClick: () => execCommand("justifyFull"), priority: "medium" },
              ]
            },
            {
              label: "Page",
              actions: [
                { icon: FileType, label: "Format", onClick: () => {
                  const formats: PageFormat[] = ["letter", "legal", "a4", "a5"];
                  const currentIndex = formats.indexOf(pageFormat);
                  setPageFormat(formats[(currentIndex + 1) % formats.length]);
                }, priority: "low" },
                { icon: FlipHorizontal, label: "Rotate", onClick: () => setOrientation(orientation === "portrait" ? "landscape" : "portrait"), priority: "low" },
                { icon: FilePlus, label: "Add page", onClick: () => addPage(), priority: "high" },
                { icon: viewMode ? Edit3 : Eye, label: viewMode ? "Edit" : "View", onClick: async () => {
                  console.log('[Mobile Edit Toggle] viewMode:', viewMode, 'editMode:', editMode, 'uploadedFileType:', uploadedFileType, 'originalFile:', !!originalFile, 'editTextLayers:', editTextLayers.length);
                  if (viewMode && viewModeImages.length > 0) {
                    if (!editMode && uploadedFileType === 'pdf' && originalFile) {
                      toast.info(tt("Preparing editable document..."));
                      try {
                        const result = await parseDocumentForEditing(originalFile);
                        if (result.html && result.html.trim()) {
                          setViewMode(false);
                          setViewModeImages([]);
                          setEditTextLayers([]);
                          setEditTextViewportSize(null);
                          if (result.metadata?.detectedFormat && result.metadata.detectedFormat in PAGE_FORMATS) {
                            setPageFormat(result.metadata.detectedFormat as PageFormat);
                          }
                          setDocumentContent(result.html);
                          if (editorRef.current) {
                            editorRef.current.innerHTML = result.html;
                            editorRef.current.contentEditable = 'true';
                            requestAnimationFrame(() =>
                              editorRef.current?.dispatchEvent(new Event('input', { bubbles: true }))
                            );
                          }
                          setEditMode(true);
                          toast.success(tt("Edit mode ready"));
                        } else {
                          setEditMode(true);
                          toast.info(tt("Edit mode enabled — use Text Box tool to annotate"));
                        }
                      } catch (err) {
                        console.error('Failed to prepare editable document:', err);
                        setEditMode(true);
                        toast.info(tt("Edit mode enabled — use Text Box tool to annotate"));
                      }
                    } else if (!editMode && uploadedFileType === 'pdf' && editTextLayers.length > 0) {
                      setEditMode(true);
                      toast.success(tt("Edit mode ready — click text to edit"));
                    } else {
                      setEditMode(!editMode);
                    }
                  } else {
                    setViewMode(!viewMode);
                  }
                }, priority: "medium" },
              ]
            },
            {
              label: "Insert",
              actions: [
                { icon: Upload, label: "Upload Doc", onClick: () => setShowUploadDialog(true), priority: "high" },
                { icon: Image, label: "Image", onClick: () => fileInputRef.current?.click(), priority: "medium" },
                { icon: List, label: "Bullet List", onClick: () => execCommand("insertUnorderedList"), priority: "low" },
                { icon: ListOrdered, label: "Numbered List", onClick: () => execCommand("insertOrderedList"), priority: "low" },
              ]
            },
            {
              label: "Tools",
              actions: [
                { icon: Calculator, label: "Calculator", onClick: () => setShowCalculator(true), priority: "low" },
                { icon: Search, label: "Find", onClick: () => setShowSearchDialog(true), priority: "medium" },
                { icon: Volume2, label: "Read Aloud", onClick: () => setShowTextReader(true), priority: "medium" },
                { icon: Highlighter, label: "Highlight", onClick: () => activateHighlighter(selectedHighlight), priority: "low" },
                { icon: Keyboard, label: "Shortcuts", onClick: () => setShowShortcutsDialog(true), priority: "low" },
              ]
            },
            {
              label: "Share & Export",
              actions: [
                ...(onPrepareSign
                  ? [{ icon: FileSignature, label: "Send to sign", onClick: () => onPrepareSign(), priority: "high" as const }]
                  : []),
                { icon: Printer, label: "Print", onClick: () => handlePrint(), priority: "high" as const },
                { icon: FileDown, label: "Export PDF", onClick: () => handleExportPDF(), priority: "high" as const },
                { icon: Download, label: "Word", onClick: () => handleDownloadDOCX(), priority: "medium" as const },
                { icon: Download, label: "HTML", onClick: () => handleDownloadHTML(), priority: "low" as const },
                { icon: Save, label: "Save as new", onClick: () => handleSaveAsNew(), priority: "low" as const },
              ]
            },
          ]}
          rightActions={[
            { icon: Bold, label: "Bold", onClick: () => execCommand("bold"), priority: "high" as const, variant: "outline" as const },
            { icon: Italic, label: "Italic", onClick: () => execCommand("italic"), priority: "high" as const, variant: "outline" as const },
            { icon: Underline, label: "Underline", onClick: () => execCommand("underline"), priority: "high" as const, variant: "outline" as const },
            { icon: Save, label: "Save", onClick: () => handleQuickSave(), priority: "high" as const, variant: "outline" as const },
            { icon: Search, label: "Find", onClick: () => setShowSearchDialog(true), priority: "high" as const, variant: "outline" as const },
            { icon: MessageSquare, label: "Comments", onClick: () => setShowComments(!showComments), priority: "high" as const, variant: showComments ? ("default" as const) : ("outline" as const) },

            ...(viewMode ? [
              { icon: Plus, label: "Add Box", onClick: addTextBox, priority: "high" as const },
              { icon: Pipette, label: "Pick Color", onClick: () => setIsColorPickerActive(!isColorPickerActive), priority: "medium" as const, variant: isColorPickerActive ? ("default" as const) : ("outline" as const) },
            ] : []),
          ]}
        />
      </div>

      {/* Zoom and Page Navigation Controls */}
      <div className="hidden md:flex items-center justify-center gap-1.5 px-2 py-1.5 border-b bg-background shrink-0 no-print zoom-controls page-navigation flex-wrap sm:flex-nowrap">
        {/* Left: Page Format & Mode */}
        <div className="flex items-center gap-1 order-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 px-1.5 text-xs gap-1 text-muted-foreground hover:text-foreground">
                <FileType className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{PAGE_FORMATS[pageFormat].name}</span>
                <span className="sm:hidden">{pageFormat.toUpperCase()}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="bg-background z-50">
              {Object.entries(PAGE_FORMATS).map(([key, format]) => (
                <DropdownMenuItem 
                  key={key} 
                  onClick={() => setPageFormat(key as PageFormat)}
                  className={pageFormat === key ? 'bg-primary/10' : ''}
                >
                  {format.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setOrientation(orientation === "portrait" ? "landscape" : "portrait")}>
                <FlipHorizontal className="h-4 w-4 mr-2" />
                {orientation === "portrait" ? tt("Landscape") : tt("Portrait")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          {(viewMode || uploadSource === 'edit') && (
            <span className="flex items-center gap-0.5 text-xs text-primary font-medium px-1.5 py-0.5 bg-primary/10 rounded">
              {editMode ? <Edit3 className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              {editMode ? tt("Edit") : tt("View")}
            </span>
          )}
          
          {isColorPickerActive && (
            <span className="flex items-center gap-0.5 text-xs text-accent font-medium animate-pulse">
              <Pipette className="h-3 w-3" />
            </span>
          )}
        </div>

        {/* Center: Zoom + Page Navigation (unified row) */}
        <div className="flex items-center gap-1 order-2 flex-1 justify-center min-w-0">
          {/* Zoom */}
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setZoomLevel(Math.max(0.25, zoomLevel - 0.25))} disabled={zoomLevel <= 0.25}>
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <button 
              onClick={() => setZoomLevel(1.0)} 
              className="text-xs font-medium min-w-[38px] text-center px-1 py-0.5 rounded hover:bg-muted transition-colors cursor-pointer"
              title={tt("Reset zoom")}
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setZoomLevel(Math.min(3.0, zoomLevel + 0.25))} disabled={zoomLevel >= 3.0}>
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Divider */}
          <div className="w-px h-4 bg-border mx-0.5 hidden sm:block" />

          {/* Page Nav */}
          {((viewMode && viewModeImages.length > 0) || (!viewMode && (effectiveTotalPages > 0 || documentContent))) && (
            <div className="flex items-center gap-0.5">
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0"
                onClick={() => { const cur = viewMode ? visiblePage : currentPage; handlePageSelect(Math.max(1, cur - 1)); }}
                disabled={(viewMode ? visiblePage : currentPage) <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs font-medium px-1.5 py-0.5 bg-primary/10 border border-primary/20 rounded min-w-[60px] text-center whitespace-nowrap">
                {viewMode ? visiblePage : currentPage} / {effectiveTotalPages}
              </span>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0"
                onClick={() => { const cur = viewMode ? visiblePage : currentPage; handlePageSelect(Math.min(effectiveTotalPages, cur + 1)); }}
                disabled={(viewMode ? visiblePage : currentPage) >= effectiveTotalPages}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={addPage} title={tt("Add Page")}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        {/* Right: Save/Export */}
        <div className="flex items-center gap-1 order-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 px-1.5 gap-1 text-xs">
                <Save className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isSaving ? tt("Saving...") : tt("Save")}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-background z-50">
              <DropdownMenuItem onClick={handleQuickSave} disabled={isSaving}>
                <Save className="h-4 w-4 mr-2" />
                {currentProjectId ? tt("Quick Save") : tt("Save to My Files")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleExportPDF}>
                <FileText className="h-4 w-4 mr-2" />
                {tt("Export as PDF")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDownloadHTML}>
                <FileText className="h-4 w-4 mr-2" />
                {tt("Save as HTML")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDownloadDOCX}>
                <FileText className="h-4 w-4 mr-2" />
                {tt("Save as DOCX")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handlePrint}>
                <FileText className="h-4 w-4 mr-2" />
                {tt("Print Document")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content Area with Page Panel */}
      <div className="flex-1 flex overflow-hidden">
        {/* Page Management Panel */}
        {showPagePanel && (
          <div className="w-64 border-r bg-background shrink-0 z-50 relative h-full overflow-auto shadow-lg">
            <PageManagementPanel
              numPages={effectiveTotalPages}
              currentPage={currentPage}
              onPageSelect={handlePageSelect}
              onAddPage={addPage}
              onDeletePage={deletePage}
              onDuplicatePage={duplicatePage}
              onMovePage={movePage}
            />
          </div>
        )}

      {/* Main Editor Area - Reduced padding for mobile */}
      <div ref={wrapperRef} className="flex-1 overflow-y-auto overflow-x-hidden md:overflow-auto scroll-smooth bg-muted/30 flex gap-0 items-start justify-center py-2 md:py-4" style={{
        scrollBehavior: 'smooth'
      }}>
        {/* Live Cursors */}
        {currentProjectId && (
          <LiveCursors cursors={cursors} containerRef={containerRef} />
        )}
        <style>{`
          .page {
            width: ${getPageDimensions().width}cm;
            max-width: ${getPageDimensions().width}cm;
            padding: 0;
            background: ${isDarkMode ? 'black' : 'white'};
            box-shadow: 0 0 20px rgba(0,0,0,0.2);
            overflow: hidden;
            position: relative;
            box-sizing: border-box;
            margin: 0 auto;
            flex-shrink: 0;
          }
          
          .page:not(.view-mode-page) {
            transform: scale(${zoomLevel});
            transform-origin: top center;
            transition: transform 0.2s ease;
            height: ${getPageDimensions().height}cm;
          }
          
          .page.view-mode-page {
            height: auto;
            overflow: visible;
            margin-bottom: 0 !important;
          }
          
          .page-content {
            /* Use calc for precise content area height minus padding */
            width: 100%;
            height: ${getPageDimensions().height}cm;
            padding: ${MARGIN_CM}cm;
            box-sizing: border-box;
            overflow: hidden;
            position: relative;
            display: block;
          }
          
          /* Ensure all children respect boundaries */
          .page-content > * {
            max-width: 100%;
            box-sizing: border-box;
          }
          
          /* Custom scrollbar for page content */
          .page-content::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          
          .page-content::-webkit-scrollbar-track {
            background: rgba(0, 0, 0, 0.05);
          }
          
          .page-content::-webkit-scrollbar-thumb {
            background: rgba(0, 0, 0, 0.2);
            border-radius: 4px;
          }
          
          .page-content::-webkit-scrollbar-thumb:hover {
            background: rgba(0, 0, 0, 0.3);
          }
          
          /* View mode visual indicator */
          .page.view-mode {
            border: 3px solid hsl(var(--primary) / 0.3);
          }
          
          /* Disable text selection cursor in view mode */
          .page.view-mode .page-content > div {
            cursor: default;
          }
          
          .page .uploaded-content,
          .page > div {
            width: 100%;
            max-width: 100%;
            box-sizing: border-box;
          }
          
          .page .pdf-page-wrapper,
          .page .docx-page-wrapper {
            width: 100% !important;
            height: 100% !important;
            max-width: 100% !important;
            max-height: 100% !important;
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            overflow: hidden;
          }
          
          .page .pdf-page,
          .page .docx-page {
            max-width: 100% !important;
            max-height: 100% !important;
            pointer-events: auto;
          }
          
          .page img {
            max-width: 100%;
            height: auto;
            object-fit: contain;
            cursor: move;
            pointer-events: auto;
          }

          /* PDF Reconstructed Page - Constrained to page dimensions */
          .pdf-page-reconstructed {
            position: relative;
            background: white;
            margin: 0;
            width: 100% !important;
            height: 100% !important;
            max-width: 100% !important;
            max-height: 100% !important;
            overflow: hidden;
            padding: 0;
            box-sizing: border-box;
          }
          
          .pdf-page-reconstructed > * {
            max-width: 100%;
            overflow: visible;
          }

          /* PDF Logo images - higher z-index */
          .pdf-logo {
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          }

          /* PDF Text Spans - Clean and minimal */
          .pdf-text-span {
            pointer-events: auto;
            cursor: text;
            transition: background-color 0.15s;
          }

          .page.edit-mode .pdf-text-span:hover {
            background: rgba(66, 153, 225, 0.1) !important;
          }

          .page.edit-mode .pdf-text-span:focus {
            background: rgba(66, 153, 225, 0.15) !important;
            outline: 1px solid rgba(66, 153, 225, 0.5);
          }

          /* PDF Reconstructed Tables */
          .pdf-reconstructed-table {
            position: absolute;
            border-collapse: collapse;
            background: white;
            pointer-events: auto;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
            
            /* CRITICAL: Ensure tables never exceed page boundaries */
            max-width: calc(100% - ${MARGIN_CM * 2}cm) !important;
            max-height: calc(100% - ${MARGIN_CM * 2}cm) !important;
          }

          .pdf-reconstructed-table td,
          .pdf-reconstructed-table th {
            border: 1px solid #999;
            padding: 6px;
            min-width: 40px;
            vertical-align: top;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            word-wrap: break-word;
            transition: background-color 0.15s;
          }

          .pdf-reconstructed-table th {
            background: #f5f5f5;
            font-weight: 600;
          }

          .page.edit-mode .pdf-reconstructed-table th:hover,
          .page.edit-mode .pdf-reconstructed-table td:hover {
            background-color: rgba(66, 153, 225, 0.08) !important;
          }

          .page.edit-mode .pdf-reconstructed-table th:focus,
          .page.edit-mode .pdf-reconstructed-table td:focus {
            background-color: rgba(66, 153, 225, 0.12) !important;
            outline: 2px solid rgba(66, 153, 225, 0.5);
            outline-offset: -2px;
          }

          /* PDF Image Wrappers */
          .pdf-image-wrapper {
            position: absolute;
            cursor: move;
            border: 2px solid transparent;
            transition: border-color 0.2s;
          }

          .page.edit-mode .pdf-image-wrapper:hover {
            border-color: rgba(66, 153, 225, 0.5);
          }
          
          /* List Styles */
          .page ul {
            list-style-type: disc;
            padding-left: 40px;
            margin: 16px 0;
          }
          
          .page ol {
            list-style-type: decimal;
            padding-left: 40px;
            margin: 16px 0;
          }
          
          .page li {
            margin: 8px 0;
            padding-left: 8px;
            display: list-item;
          }
          
          /* Nested lists */
          .page ul ul {
            list-style-type: circle;
            margin: 4px 0;
          }
          
          .page ul ul ul {
            list-style-type: square;
          }
          
          .page ol ol {
            list-style-type: lower-alpha;
            margin: 4px 0;
          }
          
          .page ol ol ol {
            list-style-type: lower-roman;
          }
          
          /* Signature hover styles */
          .signature-element:hover {
            border-color: #ccc !important;
          }
          
          @media print {
            /* Hide all UI elements */
            .no-print,
            .desktop-toolbar,
            .mobile-toolbar,
            .floating-action-menu,
            .comments-sidebar,
            .page-navigation,
            .zoom-controls,
            .ai-toolbar {
              display: none !important;
              visibility: hidden !important;
            }
            
            /* Reset body and html for printing */
            body, html {
              background: white !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            
            /* Make page content print properly */
            .page {
              margin: 0 !important;
              padding: 0 !important;
              box-shadow: none !important;
              transform: none !important;
              width: 100% !important;
              max-width: none !important;
              height: auto !important;
              page-break-after: always;
              break-after: page;
            }
            
            .page-content {
              padding: 1cm !important;
            }
            
            /* Hide the wrapper styling */
            .editor-wrapper {
              background: white !important;
              padding: 0 !important;
              overflow: visible !important;
            }
          }
        `}</style>
        <div ref={containerRef} className="mx-auto pb-0" style={{ 
          width: 'fit-content',
          zoom: fitZoom !== 1 ? fitZoom : undefined,
          minHeight: (viewMode || docxEditablePages.length > 0) ? '100vh' : 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          overflow: 'visible',
          ...(viewMode && viewModeImages.length > 0 ? {
            transform: `scale(${zoomLevel})`,
            transformOrigin: 'top center',
            transition: 'transform 0.2s ease',
          } : {}),
          ...(docxEditablePages.length > 0 ? {
            transform: `scale(${zoomLevel})`,
            transformOrigin: 'top center',
            transition: 'transform 0.2s ease',
          } : {})
        }}>
          {viewMode && viewModeImages.length > 0 ? (
            // VIEW MODE: Each image gets its own page container for proper sizing
            <>
              {viewModeImages.map((imageSrc, index) => (
                <div 
                  key={`page-${index + 1}`}
                  id={`page-${index + 1}`}
                  className="page view-mode-page"
                  style={{ 
                    position: 'relative',
                    height: 'auto',
                    overflow: 'visible',
                    marginBottom: '0px'
                  }}
                  onClick={handleCanvasClick}
                >
                  {/* Page number removed - navigation bar shows current page */}
                  
                  <img 
                    src={normalizePageImageSource(imageSrc)}
                    alt={tt("Page {0}", index + 1)}
                    onLoad={() => console.log(`✓ Page ${index + 1} loaded`)}
                    onError={(e) => {
                      console.error(`✗ Page ${index + 1} failed`, e);
                      toast.error(tt("Failed to load page {0}", index + 1));
                    }}
                    style={{
                      width: '100%',
                      height: 'auto',
                      display: 'block'
                    }}
                  />
                  
                   {/* Hybrid Edit Mode: Editable text layer over the image */}
                   {editMode && editTextLayers[index] && editTextLayers[index].length > 0 && (
                     <div 
                       style={{ 
                         position: 'absolute',
                         top: 0,
                         left: 0,
                         width: '100%',
                         height: '100%',
                         pointerEvents: 'none',
                         zIndex: 10,
                       }}
                     >
                       {(() => {
                         const pageCssWidthPx = getPageDimensions().width * CM_TO_PX;
                         const fallbackVp = { width: pageCssWidthPx, height: getPageDimensions().height * CM_TO_PX };
                         const vp = editTextViewportSize || fallbackVp;
                         const vpW = vp.width;
                         const sf = pageCssWidthPx / vpW;
                         
                         console.log(`[PDF Edit] Page ${index}: pageCssWidthPx=${pageCssWidthPx.toFixed(1)}, vpW=${vpW.toFixed(1)}, sf=${sf.toFixed(4)}, spans=${editTextLayers[index].length}, hasViewportSize=${!!editTextViewportSize}`);
                         
                         return editTextLayers[index].map((item: any, textIdx: number) => {
                           // Reflow: push this span down by the cumulative extraHeight of
                           // spans above it on the same page so growing one box never
                           // overlaps or misaligns the others.
                           const itemTop = item.y;
                           let yShift = 0;
                           for (let i = 0; i < editTextLayers[index].length; i++) {
                             if (i === textIdx) continue;
                             const other = editTextLayers[index][i];
                             const otherBottom = (other.y || 0) + (other.height || 0);
                             if (otherBottom <= itemTop && other.extraHeight) {
                               yShift += other.extraHeight;
                             }
                           }
                           const renderedTop = (itemTop + yShift) * sf - 1;
                           const baseHeight = (item.height * sf) + 2;
                           const isEditable = !item.isImage;
                           return (
                           <span
                             key={`text-${index}-${textIdx}`}
                             contentEditable
                             suppressContentEditableWarning
                             className="pdf-text-span"
                              data-page-index={index}
                              data-text-index={textIdx}
                             data-original-text={item.text}
                              style={{
                                position: 'absolute',
                                left: `${(item.x * sf) - 1}px`,
                                top: `${renderedTop}px`,
                                width: `${(item.width * sf) + 2}px`,
                                minHeight: `${baseHeight}px`,
                                height: 'auto',
                                fontSize: `${item.fontSize * sf}px`,
                                fontFamily: item.fontFamily,
                                fontWeight: item.fontWeight,
                                fontStyle: item.fontStyle,
                                letterSpacing: item.letterSpacing ? `${item.letterSpacing * sf}px` : 'normal',
                                color: item.color,
                                 textAlign: item.textAlign || 'left',
                                 lineHeight: 1.2,
                                 whiteSpace: 'pre-wrap',
                                 wordBreak: 'break-word',
                                cursor: 'text',
                                background: item.backgroundColor,
                                border: 'none',
                                outline: 'none',
                                pointerEvents: 'auto',
                                padding: '1px 1px',
                                margin: 0,
                                caretColor: item.color,
                                 overflow: 'visible',
                                 display: 'block',
                              }}
                              onFocus={(e) => {
                                 activeEditableRef.current = e.currentTarget;
                                 saveSelection();
                                e.currentTarget.style.outline = '1px solid hsl(var(--primary) / 0.5)';
                              }}
                               onMouseUp={(e) => { activeEditableRef.current = e.currentTarget; saveSelection(); }}
                               onKeyUp={(e) => {
                                 activeEditableRef.current = e.currentTarget;
                                 saveSelection();
                                 savePdfTextSpanEdit(e.currentTarget, index, textIdx);
                               }}
                               onInput={(e) => savePdfTextSpanEdit(e.currentTarget, index, textIdx)}
                             onBlur={(e) => {
                                 savePdfTextSpanEdit(e.currentTarget, index, textIdx);
                                e.currentTarget.style.outline = 'none';
                               }}
                           >
                             {item.text}
                           </span>
                           );
                         });
                       })()}
                     </div>
                   )}
                  
                  
                  {/* Overlay Text Boxes for this page */}
                  {overlayTextBoxes
                    .filter(box => {
                      // Determine which page this text box belongs to based on Y position
                      const pageHeight = getPageDimensions().height * CM_TO_PX;
                      const pageIndex = Math.floor(box.y / pageHeight);
                      return pageIndex === index;
                    })
                    .map(box => (
                      <OverlayTextBox
                        key={box.id}
                        {...box}
                        y={box.y - (index * getPageDimensions().height * CM_TO_PX)}
                        onUpdate={(boxId, updates) => {
                          // Re-apply page offset to y when updating
                          const offset = index * getPageDimensions().height * CM_TO_PX;
                          const u = { ...updates };
                          if (u.y !== undefined) u.y = u.y + offset;
                          updateTextBox(boxId, u);
                        }}
                        onDelete={deleteTextBox}
                        zoomLevel={zoomLevel}
                        pageWidth={getPageDimensions().width * CM_TO_PX}
                        pageHeight={getPageDimensions().height * CM_TO_PX}
                        marginPx={MARGIN_CM * CM_TO_PX}
                      />
                    ))
                  }
                </div>
              ))}
            </>
          ) : docxEditablePages.length > 0 ? (
            // DOCX EDITABLE MODE: Real editable HTML pages with original layout
            <>
              {/* Inject docx-preview styles */}
              {docxEditableStyles && (
                <div dangerouslySetInnerHTML={{ __html: docxEditableStyles }} style={{ display: 'none' }} />
              )}
              {docxEditablePages.map((pageHtml, index) => (
                <div
                  key={`docx-edit-page-${index + 1}`}
                  id={`page-${index + 1}`}
                  className="page view-mode-page"
                  style={{
                    position: 'relative',
                    overflow: 'visible',
                    marginBottom: '0px',
                    background: isDarkMode ? '#1a1a1a' : 'white',
                    transform: `scale(${zoomLevel})`,
                    transformOrigin: 'top center',
                    transition: 'transform 0.2s ease',
                  }}
                  onClick={handleCanvasClick}
                >
                  <div
                    contentEditable={editMode}
                    suppressContentEditableWarning
                    onFocus={(e) => { activeEditableRef.current = e.currentTarget; saveSelection(); }}
                    onMouseUp={(e) => { activeEditableRef.current = e.currentTarget; saveSelection(); }}
                    onKeyUp={(e) => { activeEditableRef.current = e.currentTarget; saveSelection(); }}
                    className="docx-editable-page"
                    style={{
                      width: `${getPageDimensions().width}cm`,
                      minHeight: `${getPageDimensions().height}cm`,
                      outline: 'none',
                      cursor: editMode ? 'text' : 'default',
                      pointerEvents: editMode ? 'auto' : 'none',
                      userSelect: editMode ? 'auto' : 'none',
                      overflow: 'hidden',
                      boxSizing: 'border-box',
                    }}
                    dangerouslySetInnerHTML={{ __html: pageHtml }}
                  />
                  
                  {/* Overlay Text Boxes for this page */}
                  {overlayTextBoxes
                    .filter(box => {
                      const pageHeight = getPageDimensions().height * CM_TO_PX;
                      const pageIndex = Math.floor(box.y / pageHeight);
                      return pageIndex === index;
                    })
                    .map(box => (
                      <OverlayTextBox
                        key={box.id}
                        {...box}
                        y={box.y - (index * getPageDimensions().height * CM_TO_PX)}
                        onUpdate={(boxId, updates) => {
                          const offset = index * getPageDimensions().height * CM_TO_PX;
                          const u = { ...updates };
                          if (u.y !== undefined) u.y = u.y + offset;
                          updateTextBox(boxId, u);
                        }}
                        onDelete={deleteTextBox}
                        zoomLevel={zoomLevel}
                        pageWidth={getPageDimensions().width * CM_TO_PX}
                        pageHeight={getPageDimensions().height * CM_TO_PX}
                        marginPx={MARGIN_CM * CM_TO_PX}
                      />
                    ))
                  }
                </div>
              ))}
            </>
          ) : (
            // EDIT MODE: Single page container
            <div 
              className={`page ${editMode ? 'edit-mode' : 'view-mode'}`} 
              style={{ position: 'relative' }}
              onClick={handleCanvasClick}
            >
              <div className="page-content">
                <div
                  ref={editorRef} 
                  contentEditable={!viewMode}
                  className="outline-none prose prose-lg max-w-none" 
                  style={{
                    fontFamily: selectedFont,
                    fontSize: `${selectedSize}px`,
                    wordWrap: 'break-word',
                    overflowWrap: 'break-word',
                    backgroundColor: isDarkMode ? "#1a1a1a" : "#ffffff",
                    color: isDarkMode ? "#ffffff" : "#000000",
                    pointerEvents: viewMode ? 'none' : 'auto',
                    userSelect: viewMode ? 'none' : 'auto',
                    height: '100%',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                  suppressContentEditableWarning
                  onFocus={(e) => { setIsEditingText(true); activeEditableRef.current = e.currentTarget; saveSelection(); }}
                  onMouseUp={(e) => { activeEditableRef.current = e.currentTarget; saveSelection(); }}
                  onKeyUp={(e) => { activeEditableRef.current = e.currentTarget; saveSelection(); }}
                  onBlur={() => setIsEditingText(false)}
                  onClick={(e) => {
                    if (currentProjectId && !viewMode) {
                      updateCursor(e.clientX, e.clientY);
                    }
                  }}
                />
              </div>
            
            {/* AI Toolbar Integration */}
              <AIToolbar 
                onInsertText={(text) => {
                  if (!editorRef.current || viewMode) return;
                  const selection = window.getSelection();
                  if (selection && selection.rangeCount > 0) {
                    const range = selection.getRangeAt(0);
                    range.deleteContents();
                    const textNode = document.createTextNode(text);
                    range.insertNode(textNode);
                  } else {
                    editorRef.current.innerHTML += `<p>${text}</p>`;
                  }
                }}
                isDarkMode={isDarkMode}
                isEditMode={isEditingText && !viewMode}
              />
              
              {/* Overlay Text Boxes in Edit Mode */}
              {!viewMode && overlayTextBoxes.map(box => (
                <OverlayTextBox
                  key={box.id}
                  {...box}
                  onUpdate={updateTextBox}
                  onDelete={deleteTextBox}
                  zoomLevel={zoomLevel}
                  pageWidth={getPageDimensions().width * CM_TO_PX}
                  pageHeight={getPageDimensions().height * CM_TO_PX}
                  marginPx={MARGIN_CM * CM_TO_PX}
                />
              ))}
              
              {/* Signature preview while dragging */}
              {draggingSignature && signaturePreviewPosition && (
                <div
                  style={{
                    position: 'absolute',
                    left: signaturePreviewPosition.x,
                    top: signaturePreviewPosition.y,
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                    opacity: 0.6,
                    zIndex: 1000,
                    padding: '4px 8px',
                    background: 'rgba(255, 255, 255, 0.95)',
                    border: '2px dashed #3b82f6',
                    borderRadius: '4px',
                  }}
                >
                  {draggingSignature.type === "draw" ? (
                    <img src={draggingSignature.data} alt={tt("Signature preview")} style={{ height: '35px', display: 'block' }} />
                  ) : (
                    <span style={{ fontFamily: 'cursive', fontSize: '18px', color: '#000' }}>
                      {draggingSignature.data}
                    </span>
                  )}
                </div>
              )}
              
              {/* Signature placement indicator */}
              {draggingSignature && !signaturePreviewPosition && (
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[200] flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); setDraggingSignature(null); setSignaturePreviewPosition(null); }}
                    className="shadow-lg bg-background"
                  >
                    {tt("✕ Cancel")}
                  </Button>
                </div>
              )}

              {/* Text box placement indicator */}
              {placingTextBox && (
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[200] flex gap-2 items-center">
                  <div className="bg-primary text-primary-foreground px-3 py-2 rounded-lg shadow-lg text-sm flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    <span>{tt("Click to place text box")}</span>
                  </div>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); setPlacingTextBox(false); }}
                    className="shadow-lg bg-background"
                  >
                    {tt("✕ Cancel")}
                  </Button>
                </div>
              )}
            </div>
          )}
          
          {/* Genius launcher — deliberate, docked, never auto-popping */}
          {/* Replaced by the left-side Genius panel */}
          {false && !geniusBubblePos && (
            <button
              type="button"
              onClick={() => setGeniusBubblePos({ x: 24, y: window.innerHeight - 120 })}
              title={tt("Genius AI — build this document")}
              className="no-print fixed bottom-4 left-4 z-[205] flex items-center gap-2 rounded-full border border-emerald-400/30 bg-background/80 backdrop-blur-xl px-3 py-2 shadow-lg shadow-emerald-500/10 hover:border-emerald-400/60 transition-all active:scale-95"
            >
              <img src={geniusAILogo} alt="" className="h-6 w-6 rounded-full object-cover" />
              <span className="text-xs font-semibold hidden sm:inline">{tt("Genius")}</span>
            </button>
          )}

          {/* Genius AI Bubble - rendered outside page to avoid overflow:hidden clipping */}

          {geniusBubblePos && (
            <>
              <div>

                <GeniusAIBubble
                  triggerPosition={geniusBubblePos}
                  isDarkMode={isDarkMode}
                  onDismiss={() => setGeniusBubblePos(null)}
                  onStreamingChunk={(chunk) => {
                    // Real-time word-by-word streaming into editor
                     if (editorRef.current && !viewMode) {
                       editorRef.current.innerHTML += chunk;
                       editorRef.current.scrollTop = editorRef.current.scrollHeight;
                       // Trigger pagination during streaming so page count grows live (respects format/margins)
                       setDocumentContent(editorRef.current.innerHTML);
                       setPages(prev => {
                         const np = [...prev];
                         np[currentPage - 1] = editorRef.current!.innerHTML;
                         return np;
                       });
                       setTimeout(() => checkAndHandleOverflow(), 50);
                     }
                   }}
                  onInsertText={(html) => {
                    // Handle uploaded PDF files (viewMode) — create overlay text box with content
                    if (viewMode && viewModeImages.length > 0) {
                      const pageHeight = getPageDimensions().height * CM_TO_PX;
                      const pageIndex = currentPage - 1;
                      const boxY = (pageIndex * pageHeight) + 50;
                      const newBox: OverlayTextBoxData = {
                        id: `genius-${Date.now()}`,
                        x: 50,
                        y: boxY,
                        width: (getPageDimensions().width * CM_TO_PX) - 100,
                        height: Math.min(400, pageHeight - 100),
                        text: html.replace(/<[^>]*>/g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
                        fontSize: 12,
                        fontFamily: 'Arial',
                        color: '#000000',
                        backgroundColor: '#ffffff',
                        borderVisible: false,
                      };
                      setOverlayTextBoxes(prev => [...prev, newBox]);
                      setGeniusBubblePos(null);
                      toast.success(tt("Genius AI content added as text box"));
                      return;
                    }
                    
                    // Handle uploaded DOCX files — insert into editable page and auto-paginate
                     if (docxEditablePages.length > 0) {
                       const pageIndex = currentPage - 1;
                       const pageEl = document.querySelector(`#page-${currentPage} .docx-editable-page`) as HTMLElement;
                       if (pageEl) {
                         pageEl.innerHTML += html;

                         // Split overflow into additional pages (no limit) preserving page format & margins
                         const maxH = getPageDimensions().height * CM_TO_PX;
                         const splitPages: string[] = [];
                         let guard = 0;
                         while (pageEl.scrollHeight > maxH + 2 && guard < 3000) {
                           guard++;
                           const kids = Array.from(pageEl.childNodes);
                           let splitAt = -1;
                           for (let i = 0; i < kids.length; i++) {
                             const k = kids[i] as HTMLElement;
                             const bottom = (k.offsetTop ?? 0) + (k.offsetHeight ?? 0);
                             if (bottom > maxH) { splitAt = i; break; }
                           }
                           if (splitAt <= 0) break;
                           const overflowNodes = kids.slice(splitAt);
                           const overflowHtml = overflowNodes.map(n =>
                             n instanceof HTMLElement ? n.outerHTML
                               : n.nodeType === Node.TEXT_NODE ? `<p>${n.textContent || ''}</p>` : ''
                           ).join('');
                           overflowNodes.forEach(n => pageEl.removeChild(n));
                           splitPages.push(overflowHtml);
                         }

                         setDocxEditablePages(prev => {
                           const newPages = [...prev];
                           newPages[pageIndex] = pageEl.innerHTML;
                           // insert overflow pages right after current
                           newPages.splice(pageIndex + 1, 0, ...splitPages);
                           return newPages;
                         });
                         if (splitPages.length > 0) {
                           toast.success(tt("Genius content inserted ({0} pages)", splitPages.length + 1));
                         } else {
                           toast.success(tt("Genius AI content inserted"));
                         }
                       }
                       setGeniusBubblePos(null);
                       return;
                     }
                    
                    // Default: in-house document
                    if (!editorRef.current) return;
                    
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = html;
                    const blocks = Array.from(tempDiv.children);
                    
                    if (blocks.length === 0) {
                      editorRef.current.innerHTML += html;
                    } else {
                      for (const block of blocks) {
                        editorRef.current.appendChild(block.cloneNode(true));
                      }
                    }
                    
                    setDocumentContent(editorRef.current.innerHTML);
                    setPages(prevPages => {
                      const newPages = [...prevPages];
                      newPages[currentPage - 1] = editorRef.current!.innerHTML;
                      return newPages;
                    });
                    setGeniusBubblePos(null);
                    
                    const recursiveOverflowCheck = (iteration: number) => {
                      if (iteration > 3000) return;
                      setTimeout(() => {
                        checkAndHandleOverflow();
                        const editor = editorRef.current;
                        if (!editor) return;
                        const pageContentEl = editor.parentElement;
                        const maxH = pageContentEl 
                          ? pageContentEl.clientHeight - 2 
                          : ((getPageDimensions().height - MARGIN_CM * 2) * CM_TO_PX);
                        if (editor.scrollHeight > maxH + 2) {
                          recursiveOverflowCheck(iteration + 1);
                        }
                      }, 150);
                    };
                    recursiveOverflowCheck(0);
                  }}
                />
              </div>
            </>
          )}

        </div>

        {/* Genius AI Task Registry */}
        <GeniusTaskRegistry
          isOpen={showTaskRegistry}
          onClose={() => setShowTaskRegistry(false)}
          isDarkMode={isDarkMode}
          onLoadContent={(html) => {
            if (editorRef.current) {
              editorRef.current.innerHTML += html;
              setDocumentContent(editorRef.current.innerHTML);
            }
            setShowTaskRegistry(false);
            toast.success(tt("Content loaded from task log"));
          }}
        />

        {/* Comments Sidebar */}
        {showComments && currentProjectId && (
          <div className="no-print comments-sidebar">
            <CommentsSidebar
            comments={comments}
            onAddComment={async (content) => {
              await addComment(content);
            }}
            onUpdateComment={updateComment}
            onDeleteComment={deleteComment}
            currentUserId={user?.id}
          />
          </div>
        )}

      {/* Version History Panel (Time Machine) */}
      <VersionHistoryPanel
        isOpen={showVersionHistory}
        onClose={() => setShowVersionHistory(false)}
        projectId={currentProjectId}
        sessionId={sessionId}
        currentContent={editorRef.current?.innerHTML || ""}
        onRestoreVersion={(version: DocumentVersion) => {
          if (editorRef.current && version.content?.html) {
            editorRef.current.innerHTML = version.content.html;
            setDocumentContent(version.content.html);
            if (version.content.font) setSelectedFont(version.content.font);
            if (version.content.size) setSelectedSize(version.content.size);
            if (version.content.darkMode !== undefined) setIsDarkMode(version.content.darkMode);
            // Log the restore as a new version
            saveVersionToDatabase(version.content.html, "restore", `Restored from v${version.version_number + 1}`);
          }
        }}
      />
      </div>
      </div>

      {/* Floating Action Menu */}
      <div className="no-print floating-action-menu">
        <FloatingActionMenu />
      </div>

      {/* Floating Signature Button — always at hand */}
      <Button
        type="button"
        onClick={() => setShowSignDialog(true)}
        title={tt("Signature")}
        aria-label={tt("Signature")}
        className="no-print fixed bottom-24 right-4 sm:right-6 z-50 h-12 w-12 rounded-full shadow-lg"
        size="icon"
      >
        <PenLine className="h-5 w-5" />
      </Button>

      {/* Floating Send-to-sign Button — only inside the Sign Studio */}
      {onPrepareSign && (
        <Button
          type="button"
          onClick={() => onPrepareSign()}
          title={tt("Send to sign")}
          aria-label={tt("Send to sign")}
          className="no-print fixed bottom-40 right-4 sm:right-6 z-50 h-12 w-12 rounded-full shadow-lg"
          size="icon"
          variant="secondary"
        >
          <FileSignature className="h-5 w-5" />
        </Button>
      )}


      {/* Save Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{currentProjectId ? tt("Save Document") : tt("Save New Document")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">{tt("Document Title")}</Label>
              <Input id="title" value={projectTitle} onChange={e => setProjectTitle(e.target.value)} placeholder={tt("Enter document title")} />
            </div>
            {lastSaved && (
              <p className="text-xs text-muted-foreground">
                {tt("Last saved:")} {lastSaved.toLocaleTimeString()}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowSaveDialog(false)}>{tt("Cancel")}</Button>
              {currentProjectId && (
                <Button variant="secondary" onClick={handleSaveAsNew}>
                  <Save className="h-4 w-4 mr-1" />
                  {tt("Save as New File")}
                </Button>
              )}
              <Button onClick={handleSaveToAccount}>
                <Save className="h-4 w-4 mr-1" />
                {currentProjectId ? tt("Save") : tt("Save")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Calculator */}
      <ScientificCalculator isOpen={showCalculator} onClose={() => setShowCalculator(false)} onInsertResult={insertCalculatorResult} />

      {/* Search Dialog */}
      <SearchDialog
        open={showSearchDialog}
        onOpenChange={setShowSearchDialog}
        onSearch={handleSearch}
        matchCount={searchMatches.length}
        currentMatch={currentSearchIndex}
        onNext={goToNextMatch}
        onPrevious={goToPreviousMatch}
        showReplace={false}
      />

      {/* Keyboard Shortcuts Dialog */}
      <ShortcutsDialog
        open={showShortcutsDialog}
        onOpenChange={setShowShortcutsDialog}
        type="document"
      />

      {/* Text Reader */}
      <TextReader
        isOpen={showTextReader}
        onClose={() => setShowTextReader(false)}
        getDocumentText={() => {
          const tempDiv = document.createElement('div');
          // PDF view mode: extract from editTextLayers or overlay text boxes
          if (viewMode && viewModeImages.length > 0) {
            const layerTexts = editTextLayers.flat().map((item: any) => item?.text || '').filter(Boolean);
            const overlayTexts = overlayTextBoxes.map(b => b.text).filter(Boolean);
            const combined = [...layerTexts, ...overlayTexts].join('\n');
            if (combined.trim()) return combined;
            return 'No extractable text found in this PDF.';
          }
          // DOCX editable pages
          if (docxEditablePages.length > 0) {
            return docxEditablePages.map(p => { tempDiv.innerHTML = p || ''; return tempDiv.textContent || ''; }).join('\n\n');
          }
          // In-house document pages
          const allPages = [...pages];
          if (editorRef.current) allPages[currentPage - 1] = editorRef.current.innerHTML;
          return allPages.map(p => { tempDiv.innerHTML = p || ''; return tempDiv.textContent || ''; }).join('\n\n');
        }}
      />

      <Dialog open={showSignDialog} onOpenChange={setShowSignDialog}>
        <DialogContent className="max-w-lg bg-background backdrop-blur-none">
          <DialogHeader>
            <DialogTitle>{tt("Add Signature")}</DialogTitle>
          </DialogHeader>
          <SignaturePad
            onChange={(dataUrl) => {
              if (!dataUrl) return;
              insertSignature({ type: "draw", data: dataUrl, id: Date.now().toString() });
            }}
          />
        </DialogContent>
      </Dialog>


      {/* File Upload Dialog */}
      <FileUploadDialog
        isOpen={showUploadDialog}
        onClose={() => setShowUploadDialog(false)}
                  onFileLoaded={(content, title, metadata, file) => {
                    // Store original file and file type for mode switching
                    if (file) setOriginalFile(file);
                    setUploadedFileType((metadata?.fileType as 'pdf' | 'docx') || null);
                    
                    // Check if content is JSON (view/hybrid/docx-editable mode)
                    try {
                      const parsed = JSON.parse(content);
                      
                      // DOCX Editable Mode
                      if (parsed.mode === 'docx-editable' && parsed.editablePages && Array.isArray(parsed.editablePages)) {
                        setDocxEditablePages(parsed.editablePages);
                        setDocxEditableStyles(parsed.styles || '');
                        setViewMode(false);
                        setViewModeImages([]);
                        setEditMode(true);
                        setEditTextLayers([]);
                        setTotalPages(parsed.editablePages.length);
                        setCurrentPage(1);
                        setVisiblePage(1);
                        setUploadSource(metadata?.uploadMode || 'edit');
                        if (editorRef.current) editorRef.current.innerHTML = '';
                        setDocumentContent('');
                        setProjectTitle(title);
                        setCurrentProjectId(null);
                        const detFormat = parsed.metadata?.detectedFormat || metadata?.detectedFormat;
                        if (detFormat && detFormat in PAGE_FORMATS) {
                          setPageFormat(detFormat as PageFormat);
                        }
                        toast.success(tt("DOCX loaded: {0} editable pages", parsed.editablePages.length));
                        setShowUploadDialog(false);
                        return;
                      }
                      
                      if ((parsed.mode === 'view' || parsed.mode === 'hybrid') && parsed.images && Array.isArray(parsed.images)) {
                        // Image-based mode - validate images
                        const validImages = parsed.images.filter((img: string) => 
                          typeof img === 'string' && (img.startsWith('data:image/jpeg;base64,') || img.startsWith('data:image/png;base64,'))
                        );
                        if (validImages.length > 0) {
                          setViewMode(true);
                          setViewModeImages(validImages);
                          setDocxEditablePages([]); // Clear editable pages
                          setTotalPages(validImages.length);
                          setCurrentPage(1);
                          setVisiblePage(1);
                          setUploadSource(metadata?.uploadMode || (parsed.mode === 'hybrid' ? 'edit' : 'view'));
                           if (parsed.mode === 'hybrid' && parsed.textLayers) {
                            setEditTextLayers(parsed.textLayers);
                            // Set viewport size BEFORE enabling edit mode
                            if (parsed.metadata?.dimensions) {
                              setEditTextViewportSize(parsed.metadata.dimensions);
                              console.log('[Upload] Viewport set from metadata:', parsed.metadata.dimensions);
                            } else {
                              const pageDims = getPageDimensions();
                              const fallbackVp = { width: pageDims.width * CM_TO_PX, height: pageDims.height * CM_TO_PX };
                              setEditTextViewportSize(fallbackVp);
                              console.warn('[Upload] No metadata dimensions, using fallback:', fallbackVp);
                            }
                            setEditMode(true);
                          }
                          if (editorRef.current) editorRef.current.innerHTML = '';
                          setDocumentContent('');
                          setProjectTitle(title);
                          setCurrentProjectId(null);
                          const detFormat = parsed.metadata?.detectedFormat || metadata?.detectedFormat;
                          if (detFormat && detFormat in PAGE_FORMATS) {
                            setPageFormat(detFormat as PageFormat);
                          }
                          toast.success(tt("Document loaded: {0} pages", validImages.length));
                          setShowUploadDialog(false);
                          return;
                        }
                      }
                    } catch {
                      // Not JSON - treat as HTML content
                    }

                    // HTML content (edit mode for PDF text-flow / DOCX)
                    {
                      const finalHtml = `<div class="uploaded-content">${content}</div>`;

                      // Reset any previous view/docx-page state so the editor renders
                      setViewMode(false);
                      setViewModeImages([]);
                      setDocxEditablePages([]);
                      setDocxEditableStyles('');
                      setEditTextLayers([]);
                      setEditTextViewportSize(null);
                      setEditMode(true);
                      setUploadSource(metadata?.uploadMode || 'edit');
                      setTotalPages(1);
                      setCurrentPage(1);
                      setVisiblePage(1);

                      // Drive content through state so it works even if the editor
                      // node isn't mounted yet (e.g. coming back from View Mode).
                      setDocumentContent(finalHtml);

                      setProjectTitle(title);
                      setCurrentProjectId(null);

                      // Apply detected format if available
                      const detFormat = metadata?.detectedFormat;
                      if (detFormat && detFormat in PAGE_FORMATS) {
                        setPageFormat(detFormat as PageFormat);
                      }

                      const applyToEditor = (attempt = 0) => {
                        const editor = editorRef.current;
                        if (!editor) {
                          if (attempt < 20) setTimeout(() => applyToEditor(attempt + 1), 100);
                          return;
                        }
                        editor.innerHTML = finalHtml;
                        editor.contentEditable = 'true';
                        editor.style.cursor = 'text';
                        editor.querySelectorAll('img').forEach(img => {
                          (img as HTMLImageElement).draggable = true;
                        });
                        // Trigger the overflow pagination handler
                        requestAnimationFrame(() => {
                          setTimeout(() => editor.dispatchEvent(new Event('input', { bubbles: true })), 150);
                        });
                      };
                      requestAnimationFrame(() => applyToEditor());

                      toast.success(tt("Document loaded in Edit Mode"));
                    }
                    setShowUploadDialog(false);
                   }}
      />

      {/* Mobile Page Navigation - Fixed at Bottom */}
      {((viewMode && viewModeImages.length > 0) || (!viewMode && (effectiveTotalPages > 0 || documentContent))) && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t p-3 z-50 no-print page-navigation">
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const cur = viewMode ? visiblePage : currentPage;
                handlePageSelect(Math.max(1, cur - 1));
              }}
              disabled={(viewMode ? visiblePage : currentPage) <= 1}
              className="flex-1 max-w-[100px]"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs font-medium px-3 py-2 bg-primary/10 border border-primary/20 rounded-md whitespace-nowrap">
              {viewMode ? visiblePage : currentPage} / {effectiveTotalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const cur = viewMode ? visiblePage : currentPage;
                handlePageSelect(Math.min(effectiveTotalPages, cur + 1));
              }}
              disabled={(viewMode ? visiblePage : currentPage) >= effectiveTotalPages}
              className="flex-1 max-w-[100px]"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}