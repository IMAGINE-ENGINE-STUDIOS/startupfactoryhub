import { lazy, Suspense, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { BUY_CREDITS_EVENT } from '@/lib/buyCredits';

const GeniusAIPlans = lazy(() => import('@/components/GeniusAIPlans'));

/** One window to buy credits from anywhere in the app (see lib/buyCredits). */
export default function BuyCreditsDialog() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string>();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    const onOpen = (e: Event) => {
      setMessage((e as CustomEvent).detail?.message);
      setOpen(true);
      queryClient.invalidateQueries({ queryKey: ['genius-plan'] });
    };
    window.addEventListener(BUY_CREDITS_EVENT, onOpen);
    return () => window.removeEventListener(BUY_CREDITS_EVENT, onOpen);
  }, [queryClient]);

  // Back from checkout: say so and show the new balance.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('credits') !== 'success') return;
    toast({ title: 'Payment received', description: 'Your credits are being added to your balance.' });
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>AI credits</DialogTitle>
          <DialogDescription>{message ?? 'Buy credits once, or choose a monthly plan.'}</DialogDescription>
        </DialogHeader>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <GeniusAIPlans />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
