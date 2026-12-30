import { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import SignedAgreementDialog from "@/components/SignedAgreementDialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { WorkText } from "@/translations/dashWork";
import { Loaded, Panel } from "../DashUI";
import { Fact, Tag, useWork, WorkHero } from "./kit";

interface Agreement {
  investor_legal_name: string | null;
  signer_name: string | null;
  signer_title: string | null;
  signed_contract_html: string | null;
  status: "profile" | "signed";
  signed_at: string | null;
}

const STEPS: [title: WorkText, text: WorkText][] = [
  ["Investor profile", "Who invests, and the name the agreement is signed with."],
  ["Signature", "The Accelerator Venture Consulting Agreement, Investor Version."],
  ["Company profiles", "The Ignition companies open to you, with their figures and documents."],
];
const SHAPES = ["rocket"] as const;

/** The member's own investor_agreements row: the same record the Ignition portal wrote at signing. */
export default function IgnitionTab() {
  const { tx, language } = useWork();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const agreement = useQuery({
    queryKey: ["ignition-agreement", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Agreement | null> => {
      // The table is not in the generated types.
      const { data, error } = await supabase.from("investor_agreements" as never)
        .select("investor_legal_name, signer_name, signer_title, signed_contract_html, status, signed_at")
        .eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data as Agreement | null;
    },
  });
  const row = agreement.data;
  const signed = row?.status === "signed";
  const at = signed ? 3 : row ? 1 : 0;
  const when = row?.signed_at && new Date(row.signed_at).toLocaleString(language, {
    dateStyle: "long", timeStyle: "short", timeZone: "America/New_York",
  });

  return (
    <div className="work">
      <WorkHero
        shapes={SHAPES}
        title={signed ? tx("Your Ignition agreement is signed") : tx("Ignition Agreement")}
        text={signed ? tx("The Ignition company profiles are open to you.") : tx("Sign once to open the profiles of the companies in the Ignition program.")}
      >
        {row !== undefined && (
          <Link to="/invest-ignition" className="work-btn">
            {signed ? tx("See the companies") : row ? tx("Continue to the signature") : tx("Start your investor profile")}
          </Link>
        )}
        {signed && <button type="button" onClick={() => setOpen(true)} className="work-btn work-btn-quiet">{tx("View or download the contract")}</button>}
      </WorkHero>
      {agreement.isError ? <div className="dash-grid"><Panel><Loaded query={agreement}>{() => null}</Loaded></Panel></div> : (
        <ol className="dash-grid md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="dash-panel">
              <span className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
                {i < at && <Check aria-label={tx("Completed")} className="h-5 w-5" />}
                {i + 1}. {tx(title)}
              </span>
              <p className="mb-4 mt-2 max-w-[40ch] text-sm leading-relaxed text-muted-foreground">{tx(text)}</p>
              {row !== undefined && <Tag tone={i < at ? "on" : i === at ? "wait" : "off"}>{i < at ? tx("Completed") : i === at ? tx("Your next step") : tx("Later")}</Tag>}
            </li>
          ))}
        </ol>
      )}
      {signed && row && (
        <div className="dash-grid">
          <Panel title={tx("Signed record")}>
            <dl className="max-w-2xl">
              {row.investor_legal_name && <Fact label={tx("Investor")}>{row.investor_legal_name}</Fact>}
              {row.signer_name && <Fact label={tx("Signed by")}>{[row.signer_name, row.signer_title].filter(Boolean).join(", ")}</Fact>}
              {when && <Fact label={tx("Signed on")}>{when} (New York)</Fact>}
              <Fact label={tx("With")}>Decahedron Ventures, LLC</Fact>
            </dl>
          </Panel>
        </div>
      )}
      <SignedAgreementDialog open={open} onOpenChange={setOpen} html={row?.signed_contract_html ?? null} title={tx("Your signed Ignition agreement")} />
    </div>
  );
}
