import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Printer } from 'lucide-react';

/**
 * Renders a stored signed agreement (investor_agreements.signed_contract_html)
 * in a dialog, with a Print / Save-as-PDF action that opens the document in a
 * printable window. Shared by the investor profile tab, the /invest-ignition
 * portal strip and the Admin Dashboard list — all read the same stored row.
 */
export default function SignedAgreementDialog({
  open,
  onOpenChange,
  html,
  title = 'Signed agreement',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  html: string | null;
  title?: string;
}) {
  const print = () => {
    if (!html) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(
      `<!DOCTYPE html><html><head><title>Accelerator Venture Consulting Agreement — Investor Version (signed)</title></head><body style="margin:0;">${html}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto">
        <div className="flex items-center justify-between gap-3 pr-8">
          <DialogTitle>{title}</DialogTitle>
          <Button size="sm" variant="outline" onClick={print} disabled={!html}>
            <Printer className="mr-2 h-4 w-4" />
            Print / Save as PDF
          </Button>
        </div>
        {html ? (
          <div
            className="overflow-x-auto rounded-md"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">The signed agreement could not be loaded.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
