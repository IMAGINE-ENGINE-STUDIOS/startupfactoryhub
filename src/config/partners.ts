export interface Partner {
  name: string;
  logo: string;
  tier: string;
  /** Optional official partner link; when set, the partners wall card links out to it. */
  url?: string;
  /** Render the logo on a light plate (for dark wordmarks that vanish on the dark card). */
  logoPlate?: boolean;
}

export const PARTNERS: Partner[] = [
  { name: "NASA", logo: "/partners/nasa-logo.png", tier: "Space Agency" },
  { name: "NASA Technology Transfer Program (T2)", logo: "/partners/nasa-t2-logo.webp", tier: "Commercialization" },
  { name: "UK Space Agency", logo: "/partners/uksa-logo.png", tier: "Space Agency" },
  { name: "APEX Accelerators", logo: "/partners/apex-accelerators-logo.png", tier: "Accelerator" },
  { name: "Google", logo: "https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png", tier: "Cloud" },
  { name: "Nasdaq", logo: "/nasdaq-logo.png", tier: "Entrepreneurship", logoPlate: true },
  { name: "F6S", logo: "/partners/f6s-logo.png", tier: "Startup" },
  { name: "TradingView", logo: "/partners/tradingview-logo.png", tier: "Finance" },
  { name: "IWG", logo: "/partners/iwg-logo.png", tier: "Workspace" },
  { name: "Startup Factory Hub", logo: "/partners/regus-logo.png", tier: "Workspace" },
  { name: "HQ", logo: "/partners/hq-logo.png", tier: "Workspace" },
  { name: "Signature by Regus", logo: "/partners/signature-regus-logo.png", tier: "Workspace" },
  { name: "Spaces", logo: "/partners/spaces-logo.png", tier: "Workspace" },
  { name: "Foxtail Coffee Co.", logo: "/partners/foxtail-coffee-logo.png", tier: "Hospitality" },
  { name: "HSBC Innovation Banking", logo: "/partners/hsbc-logo.png", tier: "Banking" },
  { name: "Advantary Capital Partners", logo: "/partners/advantary-logo.jpg", tier: "Investment" },
  { name: "Lehigh University", logo: "/lehigh-university-logo.png", tier: "Academic" },
  { name: "HubSpot", logo: "https://www.hubspot.com/hubfs/HubSpot_Logos/HubSpot-Inversed-Favicon.png", tier: "Marketing" },
  { name: "GitHub", logo: "/github-logo.png", tier: "Developer", logoPlate: true },
  { name: "MongoDB", logo: "/mongodb-logo.webp", tier: "Infrastructure" },
  { name: "Datadog", logo: "https://imgix.datadoghq.com/img/dd_logo_n_70x75.png", tier: "Technology" },
  { name: "Lovable", logo: "/partners/lovable-logo.png", tier: "Technology" },
  { name: "Decahedron Ventures", logo: "/partners/decahedron-ventures-logo.jpg", tier: "Investment" },
  { name: "Flusso Capital", logo: "/partners/flusso-capital-logo.png", tier: "Investment" },
  { name: "LivePlan", logo: "/partners/liveplan-logo.svg", tier: "Accelerator", logoPlate: true },
  { name: "UK Venture Partners", logo: "/partners/uk-venture-logo.jpg", tier: "Investment" },
  { name: "Flippa", logo: "/partners/flippa-logo.png", tier: "Marketplace" },
  { name: "Ducere University", logo: "/partners/ducere-logo.svg", tier: "Academic" },
  { name: "HackerEarth", logo: "/partners/hackerearth-logo.png", tier: "Technology" },
  { name: "Orlandopreneur", logo: "/partners/orlandopreneur-logo.png", tier: "Community" },
  { name: "Grupo Incostas", logo: "/partners/incostas-logo.svg", tier: "Business" },
  { name: "Nouel Consult", logo: "/partners/nouel-logo.png", tier: "Legal" },
  { name: "PitchPerfecter.AI", logo: "/partners/pitchperfecter-logo.png", tier: "Startup" },
  { name: "LOT Network", logo: "/partners/lotnetwork-logo.svg", tier: "Legal", logoPlate: true },
  { name: "NVIDIA Inception", logo: "/partners/nvidia-inception-logo.png", tier: "Technology", logoPlate: true },
  { name: "WorkingAdvantage", logo: "/working-advantage-logo.png", tier: "Perks", logoPlate: true },
  { name: "Notion", logo: "/partners/notion-logo.png", tier: "Productivity" },
  { name: "Moonshot.nx", logo: "/partners/moonshot-nx-logo.png", tier: "Innovation", logoPlate: true },
  { name: "National Archives", logo: "/partners/national-archives-logo.webp", tier: "Government", logoPlate: true },
  { name: "Deep Checks", logo: "/partners/deepchecks-logo.png", tier: "Technology" },
  { name: "Chase", logo: "/partners/chase-logo.png", tier: "Banking" },
  { name: "Papermark", logo: "/partners/papermark-logo.png", tier: "Documents" },
  { name: "Airtable", logo: "/partners/airtable-logo.png", tier: "Productivity" },
  { name: "Sucuri", logo: "https://www.google.com/s2/favicons?domain=sucuri.net&sz=128", tier: "Security" },
  { name: "NordVPN", logo: "https://www.google.com/s2/favicons?domain=nordvpn.com&sz=128", tier: "VPN" },
  { name: "NordPass", logo: "https://www.google.com/s2/favicons?domain=nordpass.com&sz=128", tier: "Security" },
  { name: "Surfshark", logo: "https://www.google.com/s2/favicons?domain=surfshark.com&sz=128", tier: "VPN" },
  { name: "24-7PressRelease", logo: "https://www.google.com/s2/favicons?domain=24-7pressrelease.com&sz=128", tier: "PR & Media" },
  { name: "Corel", logo: "/partners/corel-logo.svg", tier: "Software", logoPlate: true },
  { name: "Abelssoft", logo: "https://www.google.com/s2/favicons?domain=abelssoft.com&sz=128", tier: "Software" },
  { name: "O&O Software", logo: "https://www.google.com/s2/favicons?domain=oo-software.com&sz=128", tier: "Software" },
  { name: "Carta", logo: "https://www.google.com/s2/favicons?domain=carta.com&sz=128", tier: "Cap Table" },
  { name: "Multiplier", logo: "https://www.google.com/s2/favicons?domain=usemultiplier.com&sz=128", tier: "Global Hiring" },
  { name: "Every.io", logo: "https://cdn.prod.website-files.com/67bd8516c05e6b61bc3f959f/67e19528a335b3cc27964ae1_dark.png", tier: "Banking", url: "https://www.every.io/partners/every-x-startup-factory?utm_campaign=partner-page&utm_medium=partner&utm_source=every-x-startup-factory" },
  { name: "Lockheed Martin", logo: "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/resource-assets/lockheed-martin-logo.png", tier: "Defense" },
  { name: "SpaceWERX", logo: "https://www.google.com/s2/favicons?domain=spacewerx.us&sz=128", tier: "Defense" },
  { name: "University of Central Florida", logo: "https://www.google.com/s2/favicons?domain=ucf.edu&sz=128", tier: "Academic" },
];

/** Partners shown only in the brochures and pitch deck, hidden from the website
 *  wall, carousels and data rooms. UK Space Agency, Lockheed Martin and
 *  University of Central Florida: off the website wall (founder, 2026-11-21),
 *  restored to the brochures only (founder, 2026-11-27). */
const DECK_ONLY = new Set<string>(["UK Space Agency", "Lockheed Martin", "University of Central Florida"]);
export const WEBSITE_PARTNERS: Partner[] = PARTNERS.filter(p => !DECK_ONLY.has(p.name));
