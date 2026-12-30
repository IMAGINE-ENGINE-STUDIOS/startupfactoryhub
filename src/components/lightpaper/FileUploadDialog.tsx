import { tt } from "@/lib/tt";
import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload, FileText, Loader2, CheckCircle, AlertCircle, Eye } from "lucide-react";
import { toast } from "sonner";
import { parseDocument, parseDocumentAsImages, parseDocumentForEditing } from "./AdvancedDocumentParser";
import { Progress } from "@/components/ui/progress";
import { convertLegacyDocToDocx, isLegacyDoc } from "@/lib/legacyDocConverter";

interface FileUploadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onFileLoaded: (content: string, title: string, metadata?: { detectedFormat?: string; fileType?: string; uploadMode?: 'edit' | 'view' }, originalFile?: File) => void;
}

export function FileUploadDialog({ isOpen, onClose, onFileLoaded }: FileUploadDialogProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("Ready to upload...");
  const [progressValue, setProgressValue] = useState(0);
  const [isCancelled, setIsCancelled] = useState(false);
  const [uploadMode, setUploadMode] = useState<"view" | "edit" | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cancelRef = useRef<boolean>(false);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    let file = event.target.files?.[0];
    if (!file) return;

    // File size validation - 5GB limit
    const maxSize = 5 * 1024 * 1024 * 1024; // 5GB
    if (file.size > maxSize) {
      toast.error(tt("File size must be less than 5GB"));
      return;
    }

    // Extension check (basic validation)
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    if (!fileExtension || !['pdf', 'docx', 'doc'].includes(fileExtension)) {
      toast.error(tt("Please upload a PDF, DOCX or DOC file."));
      return;
    }

    // Reset states
    setIsUploading(true);
    setIsCancelled(false);
    cancelRef.current = false;
    setUploadProgress(tt("Validating file..."));
    setProgressValue(10);

    // Set 120-second timeout for large files
    timeoutRef.current = setTimeout(() => {
      if (!cancelRef.current) {
        cancelRef.current = true;
        setIsUploading(false);
        setUploadProgress(tt("Ready to upload..."));
        setProgressValue(0);
        toast.error(tt("Upload timed out. Please try a smaller file."));
      }
    }, 120000);

    try {
      const title = file.name.replace(/\.[^/.]+$/, '');

      // Legacy .doc → convert to .docx transparently
      if (isLegacyDoc(file)) {
        setUploadProgress(tt("Converting legacy .doc to .docx..."));
        setProgressValue(15);
        file = await convertLegacyDocToDocx(file);
        toast.info(tt("Legacy .doc converted to .docx"));
      }

      setProgressValue(20);
      
      
      // Use appropriate parser based on mode
      let result;
      if (uploadMode === "view") {
        result = await parseDocumentAsImages(file, (message, current, total) => {
          if (cancelRef.current) {
            throw new Error('Upload cancelled by user');
          }
          
          setUploadProgress(message);
          
          if (current && total) {
            const percent = 20 + Math.floor((current / total) * 70);
            setProgressValue(percent);
          }
        });
      } else {
        // Edit mode - use hybrid parser with background color sampling
        result = await parseDocumentForEditing(file, (message, current, total) => {
          if (cancelRef.current) {
            throw new Error('Upload cancelled by user');
          }
          
          setUploadProgress(message);
          
          // Calculate progress
          if (current && total) {
            const percent = 20 + Math.floor((current / total) * 70); // 20% to 90%
            setProgressValue(percent);
          }
        });
      }

      if (cancelRef.current) {
        throw new Error('Upload cancelled by user');
      }
      
      setUploadProgress(tt("Loading into editor..."));
      setProgressValue(95);
      
      // Pass the content to parent based on mode
      if (result.editablePages && result.editablePages.length > 0) {
        // DOCX Edit Mode: editable HTML per page
        const payload = {
          mode: 'docx-editable',
          editablePages: result.editablePages,
          styles: result.pages?.[0] || '', // Collected styles
          metadata: result.metadata,
        };
        onFileLoaded(JSON.stringify(payload), title, { detectedFormat: result.metadata.detectedFormat, fileType: result.metadata.fileType, uploadMode: uploadMode || undefined }, file);
      } else if (result.images && result.images.length > 0) {
        // Image-based rendering (View Mode or hybrid edit mode with text layers)
        const payload: any = {
          mode: result.textLayers ? 'hybrid' : 'view',
          images: result.images,
          metadata: result.metadata,
        };
        if (result.textLayers) {
          payload.textLayers = result.textLayers;
        }
        onFileLoaded(JSON.stringify(payload), title, { detectedFormat: result.metadata.detectedFormat, fileType: result.metadata.fileType, uploadMode: uploadMode || undefined }, file);
      } else {
        // Edit Mode: Pass HTML content with format metadata
        onFileLoaded(result.html, title, { detectedFormat: result.metadata.detectedFormat, fileType: result.metadata.fileType, uploadMode: uploadMode || undefined }, file);
      }
      
      setProgressValue(100);
      
      // Clear timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      // Success notification with metadata
      const fileTypeLabel = result.metadata.fileType.toUpperCase();
      const features = [];
      if (result.metadata.hasEditableText) features.push('editable text');
      if (result.metadata.hasImages) features.push('images');
      if (result.metadata.pageCount) features.push(`${result.metadata.pageCount} pages`);
      
      toast.success(
        tt("{0} loaded successfully! {1}", fileTypeLabel, String(features.join(', '))),
        { duration: 5000 }
      );
      
      setIsUploading(false);
      onClose();

    } catch (error) {
      console.error('[Upload] Error processing document:', error);
      
      if (cancelRef.current) {
        toast.info(tt("Upload cancelled"));
      } else {
        const errorMessage = error instanceof Error ? error.message : 'Failed to process document';
        toast.error(errorMessage, { duration: 6000 });
      }
      
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      setIsUploading(false);
      setIsCancelled(false);
      setUploadProgress(tt("Ready to upload..."));
      setProgressValue(0);
    }
  };

  const handleCancel = () => {
    cancelRef.current = true;
    setIsCancelled(true);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsUploading(false);
    setUploadProgress(tt("Ready to upload..."));
    setProgressValue(0);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tt("Upload Document")}</DialogTitle>
          <DialogDescription>
            {tt("Choose how to load your document")}
          </DialogDescription>
        </DialogHeader>

        {!uploadMode ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-32 flex flex-col gap-3 hover:border-primary hover:bg-primary/5"
                onClick={() => setUploadMode("view")}
              >
                <Eye className="h-8 w-8 text-primary" />
                <div className="text-center">
                  <p className="font-semibold">{tt("View Mode")}</p>
                  <p className="text-xs text-muted-foreground">{tt("Load as static image")}</p>
                </div>
              </Button>
              <Button
                variant="outline"
                className="h-32 flex flex-col gap-3 hover:border-primary hover:bg-primary/5"
                onClick={() => setUploadMode("edit")}
              >
                <FileText className="h-8 w-8 text-primary" />
                <div className="text-center">
                  <p className="font-semibold">{tt("Edit Mode")}</p>
                  <p className="text-xs text-muted-foreground">{tt("Word-compatible text")}</p>
                </div>
              </Button>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg border border-border">
                <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium mb-1">{tt("Mode Comparison:")}</p>
                  <ul className="text-muted-foreground space-y-1 text-xs">
                    <li>✓ <strong>{tt("View Mode:")}</strong> {tt("Perfect for annotations & signatures")}</li>
                    <li>✓ <strong>{tt("Edit Mode:")}</strong> {tt("Clean Word-compatible layout, no translation")}</li>
                    <li>{tt("✓ Process all pages of PDF & DOCX files")}</li>
                    <li>{tt("✓ Up to 5GB file size supported")}</li>
                  </ul>
                </div>
              </div>
            </div>
            
            <Button variant="outline" onClick={onClose}>
              {tt("Cancel")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">{tt("Mode:")}</span>
              <span className="px-2 py-1 bg-primary/10 text-primary rounded-md flex items-center gap-1">
                {uploadMode === "view" ? <Eye className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                {uploadMode === "view" ? tt("View Mode") : tt("Edit Mode")}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setUploadMode(null);
                  setUploadProgress(tt("Ready to upload..."));
                  setProgressValue(0);
                }}
                className="ml-auto"
              >
                {tt("Change Mode")}
              </Button>
            </div>
            
            <div 
              className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-all"
              onClick={() => !isUploading && fileInputRef.current?.click()}
            >
              {isUploading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <div className="w-full max-w-xs space-y-2">
                    <p className="text-sm font-medium">{uploadProgress}</p>
                    <Progress value={progressValue} className="h-2" />
                    <p className="text-xs text-muted-foreground">{progressValue}{tt("% complete")}</p>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-sm font-medium mb-2">
                    {tt("Click to upload or drag and drop")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {tt("PDF, DOCX or legacy DOC files (max 5GB)")}
                  </p>
                </>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileSelect}
              className="hidden"
              disabled={isUploading}
            />

            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg border border-border">
                <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium mb-1">{tt("Advanced Features:")}</p>
                  <ul className="text-muted-foreground space-y-1 text-xs">
                    <li>✓ <strong>{tt("View Mode:")}</strong> {tt("Load document as static image for viewing/annotation")}</li>
                    <li>✓ <strong>{tt("Edit Mode:")}</strong> {tt("Text kept in its original language — never auto-translated")}</li>
                    <li>✓ <strong>{tt("PDF:")}</strong> {tt("Converted to flowing paragraphs (Letter/A4, Word-safe fonts)")}</li>
                    <li>✓ <strong>{tt("DOCX:")}</strong> {tt("Full formatting, images, tables preserved")}</li>
                  </ul>
                </div>
              </div>
              
              <div className="flex items-start gap-2 p-3 bg-primary/10 rounded-lg border border-primary/20">
                <AlertCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium mb-1">{tt("Legacy .doc:")}</p>
                  <p className="text-xs text-muted-foreground">
                    {tt("Word 97–2003 files are converted to .docx automatically on upload.")}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {isUploading ? (
                <Button variant="outline" onClick={handleCancel}>
                  {tt("Cancel Upload")}
                </Button>
              ) : (
                <Button variant="outline" onClick={onClose}>
                  {tt("Close")}
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
