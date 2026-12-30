import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useFlowText } from "@/components/bayesforge/flowText";
import { getLanguageName } from "@/lib/aiLanguage";

export interface BayesForgeResult {
  network: { nodes: any[]; edges: any[] };
  simulation: any;
  risk: any;
  logic: any;
}

export interface CompanyContext {
  name: string;
  industry: string | null;
  stage: string | null;
  funding_amount: number | null;
  team_size: number | null;
  founded_year: number | null;
  location: string | null;
  looking_for: string[] | null;
  description: string | null;
  investments: { amount: number; status: string }[];
}

export function useBayesForgeState() {
  const { toast } = useToast();
  const { f, language } = useFlowText();
  const { user } = useAuth();
  const [idea, setIdea] = useState("");
  const [domain, setDomain] = useState("");
  const [region, setRegion] = useState("");
  const [constraints, setConstraints] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<BayesForgeResult | null>(null);
  const [activeTab, setActiveTab] = useState("summary");
  const [companyContext, setCompanyContext] = useState<CompanyContext | null>(null);
  const [includeCompanyData, setIncludeCompanyData] = useState(true);
  const [fieldsAutoFilled, setFieldsAutoFilled] = useState(false);

  const restoreResult = (payload: {
    idea?: string | null;
    domain?: string | null;
    region?: string | null;
    constraints?: string | null;
    result?: BayesForgeResult | null;
    activeTab?: string;
  }) => {
    setIdea(payload.idea || "");
    setDomain(payload.domain || "");
    setRegion(payload.region || "");
    setConstraints(payload.constraints || "");
    setResult(payload.result || null);
    setActiveTab(payload.activeTab || "summary");
  };

  const clearResult = () => {
    setResult(null);
    setActiveTab("summary");
  };

  useEffect(() => {
    if (!user) return;
    const fetchCompanyData = async () => {
      const { data: companies } = await supabase
        .from("companies")
        .select("name, industry, stage, funding_amount, team_size, founded_year, location, looking_for, description, id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1);

      if (!companies || companies.length === 0) return;
      const company = companies[0];

      const { data: investments } = await supabase
        .from("investments")
        .select("amount, status")
        .eq("company_id", company.id);

      const ctx: CompanyContext = {
        name: company.name,
        industry: company.industry,
        stage: company.stage,
        funding_amount: company.funding_amount,
        team_size: company.team_size,
        founded_year: company.founded_year,
        location: company.location,
        looking_for: company.looking_for,
        description: company.description,
        investments: investments || [],
      };
      setCompanyContext(ctx);

      if (!idea && company.description) setIdea(company.description);
      if (!domain && company.industry) setDomain(company.industry);
      if (!region && company.location) setRegion(company.location);
      setFieldsAutoFilled(true);
    };
    fetchCompanyData();
  }, [user]);

  const runAnalysis = async () => {
    if (!idea.trim()) {
      toast({ title: f("Enter a startup idea first."), variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const body: any = { idea, domain, region, constraints, language: getLanguageName(language) };
      if (includeCompanyData && companyContext) body.companyContext = companyContext;

      const { data, error } = await supabase.functions.invoke("bayesforge-analyze", { body });
      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setResult(data);
      setActiveTab("summary");
      toast({ title: f("Your analysis is ready.") });
    } catch (err: any) {
      console.error("BayesForge error:", err);
      toast({ title: f("The analysis failed. Try again."), variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    idea, setIdea, domain, setDomain, region, setRegion,
    constraints, setConstraints, isLoading, result, activeTab, setActiveTab,
    companyContext, includeCompanyData, setIncludeCompanyData,
    fieldsAutoFilled, runAnalysis, restoreResult, clearResult, setResult,
  };
}

export type BayesForgeState = ReturnType<typeof useBayesForgeState>;
