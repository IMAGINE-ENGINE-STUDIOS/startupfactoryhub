import { useState } from 'react';
import { ArrowLeft, Network } from 'lucide-react';
import BayesForgeEngine from '@/components/bayesforge/BayesForgeEngine';
import { useBayesForgeState } from '@/hooks/useBayesForgeState';
import { FlowPanel } from './FlowPanel';
import PredictiveBoard from './PredictiveBoard';

/**
 * Intelligence tab — the Predictive Intelligence board is the face of this
 * tab now (Startup Factory Hub's own Genius predictions on the global
 * startup ecosystem, with member voting). Flow (BayesForge) stays available
 * from a small corner button in the board's HUD.
 */
export const IntelligenceHub = () => {
  const [view, setView] = useState<'predictions' | 'flow'>('predictions');
  const bayesForgeState = useBayesForgeState();

  if (view === 'flow') {
    const backButton = (
      <button
        type="button"
        onClick={() => setView('predictions')}
        className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/10 bg-background/50 px-2.5 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground backdrop-blur-xl transition-all hover:bg-white/10 hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span className="hidden whitespace-nowrap text-xs normal-case tracking-normal md:inline">
          Predictions
        </span>
      </button>
    );

    return (
      <div className="flex w-full max-w-full flex-col gap-3 min-h-[520px]">
        <BayesForgeEngine state={bayesForgeState} sourceSelector={backButton} />
      </div>
    );
  }

  const flowButton = (
    <button
      type="button"
      onClick={() => setView('flow')}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-transparent px-2.5 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground transition-all hover:border-white/10 hover:bg-white/10 hover:text-foreground"
      aria-label="Open Flow"
      title="Flow — probabilistic startup modeling"
    >
      <Network className="h-3.5 w-3.5" />
      <span className="hidden whitespace-nowrap text-xs normal-case tracking-normal md:inline">
        Flow
      </span>
    </button>
  );

  return (
    <div className="flex w-full max-w-full flex-col gap-3 min-h-[520px]">
      <FlowPanel namespace="predictions" hudRight={flowButton}>
        <PredictiveBoard />
      </FlowPanel>
    </div>
  );
};
