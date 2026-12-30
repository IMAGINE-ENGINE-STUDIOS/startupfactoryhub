import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import BayesForgeEngine from "@/components/bayesforge/BayesForgeEngine";
import { useLanguage } from "@/contexts/LanguageContext";
import { useBayesForgeState } from "@/hooks/useBayesForgeState";
import MarketBoard from "./MarketBoard";

/** The Intelligence tab: the prediction market, and Flow to model an idea. */
export const IntelligenceHub = () => {
  const { t } = useLanguage();
  const [flow, setFlow] = useState(false);
  const flowState = useBayesForgeState();

  if (!flow) return <MarketBoard onOpenFlow={() => { setFlow(true); window.scrollTo({ top: 0 }); }} />;
  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setFlow(false)} className="dash-link inline-flex items-center gap-2">
        <ArrowLeft aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
        {t("market.back")}
      </button>
      <BayesForgeEngine state={flowState} />
    </div>
  );
};
