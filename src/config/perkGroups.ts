import type { Perk } from "@/config/perks";

/** The directory's filters. Each perk keeps its own badge (its exact kind). */
export const PERK_GROUPS = [
  "Build and design",
  "Sales and CRM",
  "Marketing",
  "Money and legal",
  "Team and hiring",
  "Cloud and data",
  "Security",
  "Productivity",
  "Phone and support",
  "Commerce and operations",
] as const;
export type PerkGroup = (typeof PERK_GROUPS)[number];

const BADGES: Record<PerkGroup, string[]> = {
  "Build and design": ["Builder", "AI Builder", "AI Credits", "AI Design", "Design", "Branding", "Website Builder", "Web Platform", "Video", "AI Voice", "Streaming", "Developer", "AI Development", "AI Platform", "Website Feedback", "Accessibility", "Chat APIs", "Software", "Desktop Apps"],
  "Sales and CRM": ["CRM", "Sales", "Sales AI", "Sales Leads", "Sales Calls", "Outreach", "Data", "B2B Data", "B2B Directory", "Trade Data"],
  Marketing: ["Marketing", "PR & Media", "Social Media", "Social Analytics", "Email", "Email Marketing", "Email Design", "Email Delivery", "Email Deliverability", "Monitoring", "Direct Mail", "Influencer Marketing", "Advertising", "AI Marketing", "AI Growth", "SEO Data", "Surveys", "Webinars", "QR Codes", "Community", "Courses", "Analytics", "Call Tracking"],
  "Money and legal": ["Finance", "Planning", "Banking", "Cap Table", "Credit Repair", "Business Setup", "Formation", "Tax Software", "Tax Filing", "Payments", "Rewards", "Time & Billing", "Accounting Sync", "Insurance", "Fundraising", "Marketplace", "E-Signature", "E-Signatures", "Travel & Expense"],
  "Team and hiring": ["Hiring", "HR Platform", "Global Hiring", "Global Payroll", "Payroll & HR", "Virtual Assistants", "Screening", "Workforce", "Scheduling", "Time Tracking", "Team Ops", "Training", "Workplace", "Workspace", "Lifestyle"],
  "Cloud and data": ["Cloud Savings", "Hosting", "Web Hosting", "Database", "GPU Cloud", "Cloud Backup", "Data Sync", "Web Data", "Proxies", "Remote Access", "IT Services"],
  Security: ["Security", "VPN", "Passwords", "Cybersecurity", "Privacy", "Secure Storage"],
  Productivity: ["Productivity", "Documents", "Doc Sharing", "PDF Tools", "Notes", "Meeting Notes", "Meeting AI", "Automation", "AI Knowledge"],
  "Phone and support": ["Communications", "Messaging", "Phone", "Phone System", "Business Services", "Answering Service", "Support", "Helpdesk", "Help Desk"],
  "Commerce and operations": ["E-commerce", "E-commerce Ops", "Shopify Themes", "Print on Demand", "Marketplace Analytics", "Retail Ops", "Inventory", "Shipping", "Logistics", "Manufacturing", "Barcodes", "Fleet & Ops", "Construction", "Home Services", "Hospitality", "Fitness Coaching", "Ticketing", "Business Travel", "Travel eSIM"],
};

const BY_BADGE = new Map<string, PerkGroup>(
  PERK_GROUPS.flatMap((group) => BADGES[group].map((badge) => [badge, group] as [string, PerkGroup])),
);

/** A new badge that nobody has placed yet lands in "Productivity". */
export const perkGroup = (perk: Perk): PerkGroup => BY_BADGE.get(perk.badge) ?? "Productivity";
