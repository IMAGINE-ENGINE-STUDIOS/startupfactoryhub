import { VC_NETWORKS, type VCNetwork } from "@/config/vc-networks";

// Auto-match: scans every registered startup profile (the companies table)
// and categorizes it under each VC network / fund whose criteria it fits.
// A startup that fits several funds appears in EACH fund's list — matches
// are computed per network, independently. The scan runs client-side in the
// admin VC Networks tab every time the tab opens (and on Rescan), so a
// newly registered startup is categorized automatically on the next scan.

export interface MatchableCompany {
  id: string;
  name: string;
  description: string | null;
  industry: string | null;
  stage: string | null;
  location: string | null;
  funding_amount: number | null;
  pitch_deck_url: string | null;
  looking_for: string[] | null;
  created_at: string;
  // Annual revenue in USD when known — not a profile field; supplied by the
  // deck analysis. Required by funds with a minRevenue bar (e.g. 7BC $100M+).
  revenue?: number | null;
  // Valuation in USD from the deck analysis, when the deck states one.
  valuation?: number | null;
  // HQ location found in the deck by the analysis — used for the location
  // filter when present, ahead of the profile location.
  hqLocation?: string | null;
  // Extra matchable text from the deck analysis (sector keywords, business
  // model) folded into the keyword haystack.
  extraText?: string | null;
}

export interface NetworkMatch {
  company: MatchableCompany;
  fit: "strong" | "possible";
  reasons: string[];
}

export interface NetworkMatches {
  network: VCNetwork;
  matches: NetworkMatch[];
}

const STAGE_LABELS: Record<string, string> = {
  idea: "Idea",
  mvp: "MVP",
  seed: "Seed",
  series_a: "Series A",
  series_b: "Series B",
  series_c: "Series C",
  growth: "Growth",
};

export function stageLabel(stage: string | null): string {
  if (!stage) return "Stage not set";
  return STAGE_LABELS[stage] ?? stage;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function keywordHit(text: string, keyword: string): boolean {
  return new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "i").test(text);
}

function haystack(company: MatchableCompany): string {
  return [company.name, company.industry ?? "", company.description ?? "", ...(company.looking_for ?? []), company.extraText ?? ""]
    .join(" ")
    .toLowerCase()
    .replace(/[_-]+/g, " ");
}

export function matchCompanyToNetwork(
  company: MatchableCompany,
  network: VCNetwork,
): NetworkMatch | null {
  const text = haystack(company);

  // Revenue bar (e.g. 7BC: only companies generating $100M+). Revenue comes
  // from the deck analysis — unknown revenue cannot clear the bar.
  if (network.minRevenue) {
    if (company.revenue == null || company.revenue < network.minRevenue) return null;
  }

  // Location filter (e.g. Flashpoint: Europe / Israel only; LevelUp, Proof
  // VC and Laconia: United States). The deck's HQ wins over the profile
  // location when the analysis found one. Unknown location cannot pass.
  const locationText = (company.hqLocation ?? company.location ?? "")
    .toLowerCase()
    .replace(/[_-]+/g, " ");
  let locationReason: string | null = null;
  if (network.matchLocations && network.matchLocations.length > 0) {
    const hit = network.matchLocations.find((k) => keywordHit(locationText, k));
    if (!hit) return null;
    locationReason = `Location match: ${company.hqLocation ?? company.location}`;
  }

  for (const excluded of network.excludeKeywords ?? []) {
    if (keywordHit(text, excluded)) return null;
  }

  const keywords = network.matchKeywords ?? [];
  const reasons: string[] = [];
  let sectorHit = false;
  if (keywords.length === 0) {
    sectorHit = true;
    reasons.push("Sector-agnostic — any sector qualifies");
  } else {
    const hit = keywords.find((k) => keywordHit(text, k));
    if (hit) {
      sectorHit = true;
      reasons.push(`Sector match: “${hit}”`);
    }
  }

  const stages = network.matchStages ?? [];
  let stageHit = false;
  if (company.stage && stages.includes(company.stage)) {
    stageHit = true;
    reasons.push(`Stage match: ${stageLabel(company.stage)}`);
  }

  if (network.minRevenue && company.revenue != null) {
    reasons.unshift(
      `Revenue $${Math.round(company.revenue / 1_000_000)}M — clears the fund's $${Math.round(network.minRevenue / 1_000_000)}M revenue bar`,
    );
  }
  if (locationReason) reasons.push(locationReason);

  if (!sectorHit && !stageHit) return null;
  if (sectorHit && stageHit) return { company, fit: "strong", reasons };
  return {
    company,
    fit: "possible",
    reasons: [
      ...reasons,
      sectorHit ? "Stage is outside the fund's core range" : "Sector is not clearly in the fund's mandate",
    ],
  };
}

export function matchCompanies(companies: MatchableCompany[]): NetworkMatches[] {
  return VC_NETWORKS.filter((n) => n.status === "active").map((network) => ({
    network,
    matches: companies
      .map((c) => matchCompanyToNetwork(c, network))
      .filter((m): m is NetworkMatch => m !== null)
      // Newest registrations first.
      .sort((a, b) => (a.company.created_at < b.company.created_at ? 1 : a.company.created_at > b.company.created_at ? -1 : 0)),
  }));
}
