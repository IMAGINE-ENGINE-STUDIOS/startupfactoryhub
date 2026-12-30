import { tt } from "@/lib/tt";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, Mail, Link as LinkIcon, Check } from "lucide-react";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";

interface ShareDialogProps {
  isOpen: boolean;
  onClose: () => void;
  shareData: {
    shareUrl: string;
    shareToken: string;
    documentTitle: string;
  } | null;
  onSendEmail: (email: string, message: string, accessLevel: 'view' | 'sign' | 'edit') => Promise<void>;
}

export default function ShareDialog({ isOpen, onClose, shareData, onSendEmail }: ShareDialogProps) {
  const [copied, setCopied] = useState(false);
  const [accessLevel, setAccessLevel] = useState<"view" | "sign" | "edit">("sign");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [expiresAt, setExpiresAt] = useState<Date | undefined>(undefined);

  const copyToClipboard = () => {
    if (!shareData) return;
    navigator.clipboard.writeText(shareData.shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(tt("Link copied to clipboard"));
  };

  const handleSendEmail = async () => {
    if (!email || !shareData) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast.error(tt("Please enter a valid email address"));
      return;
    }

    setLoading(true);
    try {
      await onSendEmail(email, message, accessLevel);
      setEmail("");
      setMessage("");
      toast.success(tt("Invitation sent to {0}", email));
    } catch (error: any) {
      console.error("Error sending email:", error);
      toast.error(tt("Failed to send email"));
    } finally {
      setLoading(false);
    }
  };

  if (!shareData) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tt("Share PDF Document")}</DialogTitle>
          <DialogDescription>
            "{shareData.documentTitle}"
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="link" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="link">
              <LinkIcon className="h-4 w-4 mr-2" />
              {tt("Link")}
            </TabsTrigger>
            <TabsTrigger value="email">
              <Mail className="h-4 w-4 mr-2" />
              {tt("Email")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="link" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="access-level">{tt("Access Level")}</Label>
              <Select value={accessLevel} onValueChange={(v: any) => setAccessLevel(v)}>
                <SelectTrigger id="access-level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="view">{tt("View only")}</SelectItem>
                  <SelectItem value="sign">{tt("Can sign")}</SelectItem>
                  <SelectItem value="edit">{tt("Can edit")}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {accessLevel === 'view' && tt("Recipients can only view the PDF")}
                {accessLevel === 'sign' && tt("Recipients can view and add signatures")}
                {accessLevel === 'edit' && tt("Recipients can view, sign, and edit annotations")}
              </p>
            </div>

            <div className="space-y-2">
              <Label>{tt("Expires")}</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {expiresAt ? format(expiresAt, "PPP") : tt("Never")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={expiresAt}
                    onSelect={setExpiresAt}
                    disabled={(date) => date < new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>{tt("Share Link")}</Label>
              <div className="flex gap-2">
                <Input value={shareData.shareUrl} readOnly className="text-sm" />
                <Button
                  onClick={copyToClipboard}
                  size="icon"
                  variant="outline"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {tt("Anyone with this link can")} {accessLevel} {tt("the document")}
              </p>
            </div>
          </TabsContent>

          <TabsContent value="email" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="recipient-email">{tt("Recipient Email *")}</Label>
              <Input
                id="recipient-email"
                type="email"
                placeholder={tt("colleague@example.com")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="access-level-email">{tt("Access Level")}</Label>
              <Select value={accessLevel} onValueChange={(v: any) => setAccessLevel(v)}>
                <SelectTrigger id="access-level-email">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="view">{tt("View only")}</SelectItem>
                  <SelectItem value="sign">{tt("Can sign")}</SelectItem>
                  <SelectItem value="edit">{tt("Can edit")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">{tt("Personal Message (Optional)")}</Label>
              <Textarea
                id="message"
                placeholder={tt("Add a message to your invitation...")}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
              />
            </div>

            <Button onClick={handleSendEmail} disabled={loading || !email} className="w-full">
              {loading ? tt("Sending...") : tt("Send Invitation")}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}