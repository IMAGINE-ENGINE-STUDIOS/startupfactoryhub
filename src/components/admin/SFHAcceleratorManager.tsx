import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Rocket, 
  ExternalLink, 
  Copy, 
  Save, 
  Users, 
  Building2, 
  FileText, 
  BarChart3,
  CheckCircle,
  XCircle,
  RefreshCw,
  Globe,
  Link,
  Calendar,
  UserPlus,
  Mail,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { CohortManagement } from '@/components/accelerator/CohortManagement';
import AddStartupToPortfolioDialog from '@/components/accelerator/AddStartupToPortfolioDialog';

const SFH_ACCELERATOR_ID = 'abd41d15-f707-4e36-b2f5-3a08d7b7b13a';
const IGNITION_COHORT_ID = 'e55ea8ef-0381-4a1c-8815-2b63f824854f';

// Revenue categorization for public (anonymous-form) applications — founder order 2026-12-28.
// Categories persist on public_cohort_applications and are admin-editable; new rows default to 'not_reviewed'.
const REVENUE_CATEGORY_META: Record<string, { label: string; order: number; badgeClass: string }> = {
  revenue_generating: { label: 'Revenue Generating', order: 0, badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' },
  paying_traction: { label: 'Paying Traction', order: 1, badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-400/30' },
  claimed_not_verified: { label: 'Claimed – Not Verified', order: 2, badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  not_reviewed: { label: 'Not Reviewed', order: 3, badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-400/30' },
  no_revenue: { label: 'No Revenue', order: 4, badgeClass: 'bg-white/[0.04] text-muted-foreground border-white/10' },
};
const REVENUE_CATEGORY_OPTIONS = Object.entries(REVENUE_CATEGORY_META)
  .sort((a, b) => a[1].order - b[1].order)
  .map(([value, meta]) => ({ value, label: meta.label }));

interface SFHProfile {
  id: string;
  organization_name: string;
  description: string | null;
  website: string | null;
  external_link: string | null;
  program_duration: string | null;
  equity_percentage: number | null;
  funding_offered: number | null;
  is_accepting_applications: boolean | null;
  logo_url: string | null;
  location: string | null;
  total_cohorts: number | null;
  total_startups_supported: number | null;
}

interface Cohort {
  id: string;
  accelerator_id?: string;
  accelerator_name?: string | null;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  application_deadline: string | null;
  max_startups: number;
  current_startups: number;
  status: string;
  funding_per_startup: number | null;
  equity_percentage: number | null;
  focus_industries: string[] | null;
  enrollment_fee: number | null;
}

const SFHAcceleratorManager = () => {
  const { toast } = useToast();
  const [profile, setProfile] = useState<SFHProfile | null>(null);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [stats, setStats] = useState({ totalApplications: 0, totalStartups: 0 });
  const [applicationCounts, setApplicationCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<SFHProfile>>({});
  const [selectedCohort, setSelectedCohort] = useState<Cohort | null>(null);
  const [cohortSheetOpen, setCohortSheetOpen] = useState(false);
  const [cohortEditData, setCohortEditData] = useState<Partial<Cohort>>({});
  const [cohortSaving, setCohortSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [addStartupOpen, setAddStartupOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch ALL accelerator profiles — this manager now covers every SFH program,
      // not only the MVP accelerator (founder order 2026-12-28). The overview/profile
      // editor below still edits the MVP program profile.
      const { data: allProfiles, error: profilesError } = await supabase
        .from('accelerator_profiles')
        .select('*');

      if (profilesError) throw profilesError;

      const profilesList = (allProfiles || []) as SFHProfile[];
      const acceleratorNames: Record<string, string> = {};
      profilesList.forEach(p => { acceleratorNames[p.id] = p.organization_name; });

      const profileData = profilesList.find(p => p.id === SFH_ACCELERATOR_ID) || null;
      if (!profileData) throw new Error('SFH Accelerator profile not found');
      setProfile(profileData);
      setFormData(profileData);

      // Fetch cohorts across ALL accelerators so every cohort and its
      // applications are visible (Ignition, Sprint #1, Aerospace, MVP, ...).
      const { data: cohortsData } = await supabase
        .from('accelerator_cohorts')
        .select('*')
        .order('created_at', { ascending: false });

      const cohortsList = ((cohortsData || []) as Cohort[]).map(c => ({
        ...c,
        accelerator_name: c.accelerator_id ? (acceleratorNames[c.accelerator_id] || null) : null,
      }));
      setCohorts(cohortsList);

      // Fetch stats
      if (cohortsList.length > 0) {
        const cohortIds = cohortsList.map(c => c.id);

        const [{ data: appRows }, { data: publicAppRows }] = await Promise.all([
          supabase.from('cohort_applications').select('cohort_id').in('cohort_id', cohortIds),
          supabase.from('public_cohort_applications').select('cohort_id').in('cohort_id', cohortIds),
        ]);

        const allAppRows = [...(appRows || []), ...(publicAppRows || [])];

        const counts: Record<string, number> = {};
        allAppRows.forEach(row => {
          counts[row.cohort_id] = (counts[row.cohort_id] || 0) + 1;
        });
        setApplicationCounts(counts);

        const totalApps = allAppRows.length;


        const { count: startupCount } = await supabase
          .from('cohort_startups')
          .select('*', { count: 'exact', head: true })
          .in('cohort_id', cohortIds);

        setStats({
          totalApplications: totalApps,
          totalStartups: startupCount || 0,
        });
      }
    } catch (error) {
      console.error('Error fetching SFH data:', error);
      toast({ title: 'Error loading program data', variant: 'destructive' });
    } finally {
      setLoading(false);
      setRefreshKey(k => k + 1);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSelectCohort = (cohort: Cohort) => {
    setSelectedCohort(cohort);
    setCohortEditData({ ...cohort });
    setCohortSheetOpen(true);
  };

  const handleSaveCohort = async () => {
    if (!selectedCohort) return;
    setCohortSaving(true);
    try {
      await handleUpdateCohort(selectedCohort.id, {
        name: cohortEditData.name,
        description: cohortEditData.description,
        status: cohortEditData.status,
        start_date: cohortEditData.start_date,
        end_date: cohortEditData.end_date,
        application_deadline: cohortEditData.application_deadline,
        max_startups: cohortEditData.max_startups,
        funding_per_startup: cohortEditData.funding_per_startup,
        equity_percentage: cohortEditData.equity_percentage,
      });
      toast({ title: 'Cohort updated successfully!' });
      setCohortSheetOpen(false);
      setSelectedCohort(null);
    } catch {
      toast({ title: 'Error updating cohort', variant: 'destructive' });
    } finally {
      setCohortSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('accelerator_profiles')
        .update({
          organization_name: formData.organization_name,
          description: formData.description,
          website: formData.website,
          external_link: formData.external_link,
          program_duration: formData.program_duration,
          equity_percentage: formData.equity_percentage ? Number(formData.equity_percentage) : null,
          funding_offered: formData.funding_offered ? Number(formData.funding_offered) : null,
          is_accepting_applications: formData.is_accepting_applications,
          location: formData.location,
        })
        .eq('id', SFH_ACCELERATOR_ID);

      if (error) throw error;
      toast({ title: 'Program profile saved successfully!' });
      fetchData();
    } catch (error) {
      console.error('Error saving profile:', error);
      toast({ title: 'Error saving profile', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCohort = async (cohortData: Partial<Cohort>) => {
    const { data, error } = await supabase
      .from('accelerator_cohorts')
      .insert({
        ...cohortData,
        accelerator_id: SFH_ACCELERATOR_ID,
        name: cohortData.name || 'New Cohort',
        max_startups: cohortData.max_startups || 10,
        current_startups: 0,
        status: cohortData.status || 'upcoming',
      })
      .select()
      .single();

    if (error) throw error;
    fetchData();
    return data;
  };

  const handleUpdateCohort = async (cohortId: string, updates: Partial<Cohort>) => {
    const { error } = await supabase
      .from('accelerator_cohorts')
      .update(updates)
      .eq('id', cohortId);

    if (error) throw error;
    fetchData();
  };

  const handleDeleteCohort = async (cohortId: string) => {
    try {
      // Delete cascading data first
      await supabase.from('cohort_applications').delete().eq('cohort_id', cohortId);
      await supabase.from('cohort_startups').delete().eq('cohort_id', cohortId);

      const { error } = await supabase
        .from('accelerator_cohorts')
        .delete()
        .eq('id', cohortId);

      if (error) throw error;
      toast({ title: 'Cohort deleted successfully' });
      fetchData();
    } catch (err) {
      console.error('Error deleting cohort:', err);
      toast({ title: 'Error deleting cohort', variant: 'destructive' });
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: 'Copied to clipboard!' });
  };

  const handlePostCohortToFeed = async (cohort: Cohort) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: 'You must be logged in', variant: 'destructive' });
        return;
      }

      const applicationUrl = `/cohorts/${cohort.id}/apply`;

      const cohortData = {
        cohort_id: cohort.id,
        name: cohort.name,
        description: cohort.description,
        deadline: cohort.application_deadline,
        funding: cohort.funding_per_startup,
        equity: cohort.equity_percentage,
        enrollment_fee: cohort.enrollment_fee,
        industries: cohort.focus_industries,
        accelerator_name: cohort.accelerator_name || profile?.organization_name || 'SFH Accelerator',
        accelerator_logo: profile?.logo_url,
        accelerator_id: cohort.accelerator_id || SFH_ACCELERATOR_ID,
        application_url: applicationUrl,
      };

      const content = `🚀 New Cohort: ${cohort.name}\n\n${cohort.description || 'Apply now to join our accelerator program!'}`;

      const { error } = await supabase
        .from('feed_posts')
        .insert({
          user_id: user.id,
          post_type: 'cohort' as any,
          content,
          cohort_data: cohortData,
        });

      if (error) throw error;

      toast({ title: 'Cohort posted to community feed!' });
    } catch (error) {
      console.error('Error posting cohort to feed:', error);
      toast({ title: 'Error posting to feed', variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!profile) {
    return (
      <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">SFH Accelerator profile not found. Please check the database.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Rocket className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-['Space_Grotesk'] tracking-wide">{profile.organization_name}</h2>
            <p className="text-sm text-muted-foreground">Cohorts & Program Management — all SFH programs</p>
          </div>
          <Badge variant={profile.is_accepting_applications ? 'default' : 'secondary'} className="ml-2 font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">
            {profile.is_accepting_applications ? (
              <><CheckCircle className="h-3 w-3 mr-1" /> Accepting Applications</>
            ) : (
              <><XCircle className="h-3 w-3 mr-1" /> Closed</>
            )}
          </Badge>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData} className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Cohorts', value: cohorts.length, icon: <BarChart3 className="h-5 w-5 text-primary" /> },
          { label: 'Total Startups', value: profile.total_startups_supported || stats.totalStartups, icon: <Building2 className="h-5 w-5 text-primary" /> },
          { label: 'Applications', value: stats.totalApplications, icon: <FileText className="h-5 w-5 text-muted-foreground" /> },
          { label: 'Active Cohorts', value: cohorts.filter(c => c.status === 'in_progress' || c.status === 'applications_open').length, icon: <Users className="h-5 w-5 text-muted-foreground" /> },
        ].map(stat => (
          <Card key={stat.label} className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
            <CardContent className="p-4 flex items-center gap-3">
              {stat.icon}
              <div>
                <p className="text-2xl font-bold font-['JetBrains_Mono']">{stat.value}</p>
                <p className="font-['JetBrains_Mono'] uppercase tracking-[0.18em] text-[10px] text-[#4E7A73]">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Platform Landing Page + External Link Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Platform public page — always shown */}
        <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md border-l-4 border-l-primary">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <Rocket className="h-4 w-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="font-['JetBrains_Mono'] uppercase tracking-[0.18em] text-[10px] text-[#4E7A73] mb-1">Platform Landing Page</p>
                  <p className="text-sm font-medium truncate">{window.location.origin}/mvp-program</p>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" className="bg-[#0A1418] border border-cyan-400/15 rounded-md" onClick={() => copyToClipboard(`${window.location.origin}/mvp-program`)}>
                  <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
                </Button>
                <Button size="sm" variant="outline" className="bg-[#0A1418] border border-cyan-400/15 rounded-md" onClick={() => window.open('/mvp-program', '_blank')}>
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Custom external link — only if set */}
        {profile.external_link && (
          <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md border-l-4 border-l-accent">
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Link className="h-4 w-4 text-accent shrink-0" />
                  <div className="min-w-0">
                    <p className="font-['JetBrains_Mono'] uppercase tracking-[0.18em] text-[10px] text-[#4E7A73] mb-1">External Program Link</p>
                    <p className="text-sm font-medium truncate">{profile.external_link}</p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="outline" className="bg-[#0A1418] border border-cyan-400/15 rounded-md" onClick={() => copyToClipboard(profile.external_link!)}>
                    <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
                  </Button>
                  <Button size="sm" variant="outline" className="bg-[#0A1418] border border-cyan-400/15 rounded-md" onClick={() => window.open(profile.external_link!, '_blank')}>
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
          <TabsTrigger value="overview">Overview & Profile</TabsTrigger>
          <TabsTrigger value="cohorts">Cohorts ({cohorts.length})</TabsTrigger>
          <TabsTrigger value="applications">Applications ({stats.totalApplications})</TabsTrigger>
          <TabsTrigger value="portfolio">Portfolio ({stats.totalStartups})</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
            <CardHeader>
              <CardTitle className="text-base font-['Space_Grotesk'] tracking-wide">Program Profile</CardTitle>
              <CardDescription>Edit the SFH MVP Accelerator program details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Organization Name</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    value={formData.organization_name || ''}
                    onChange={e => setFormData(p => ({ ...p, organization_name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Location</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    value={formData.location || ''}
                    onChange={e => setFormData(p => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. Orlando, FL"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Website URL</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    value={formData.website || ''}
                    onChange={e => setFormData(p => ({ ...p, website: e.target.value }))}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-primary" />
                    External Program Link
                  </Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    value={formData.external_link || ''}
                    onChange={e => setFormData(p => ({ ...p, external_link: e.target.value }))}
                    placeholder="https://apply.startupfactoryhub.com/..."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Program Duration</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    value={formData.program_duration || ''}
                    onChange={e => setFormData(p => ({ ...p, program_duration: e.target.value }))}
                    placeholder="e.g. 4 weeks"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Equity Percentage (%)</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    type="number"
                    value={formData.equity_percentage ?? ''}
                    onChange={e => setFormData(p => ({ ...p, equity_percentage: e.target.value ? Number(e.target.value) : null }))}
                    placeholder="e.g. 5"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Funding Offered ($)</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    type="number"
                    value={formData.funding_offered ?? ''}
                    onChange={e => setFormData(p => ({ ...p, funding_offered: e.target.value ? Number(e.target.value) : null }))}
                    placeholder="e.g. 25000"
                  />
                </div>
                <div className="flex items-center gap-3 pt-6">
                  <Switch
                    checked={formData.is_accepting_applications ?? false}
                    onCheckedChange={checked => setFormData(p => ({ ...p, is_accepting_applications: checked }))}
                  />
                  <Label>Accepting Applications</Label>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                  value={formData.description || ''}
                  onChange={e => setFormData(p => ({ ...p, description: e.target.value }))}
                  rows={4}
                  placeholder="Describe the MVP Accelerator program..."
                />
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Profile
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Cohorts Tab */}
        <TabsContent value="cohorts" className="space-y-4">
          {/* Direct Enrollment Button */}
          <div className="flex justify-end">
            <Button
              variant="outline"
              className="gap-2 bg-[#0A1418] border border-cyan-400/15 rounded-md"
              onClick={() => setAddStartupOpen(true)}
              disabled={cohorts.length === 0}
            >
              <UserPlus className="h-4 w-4" />
              Add Startup Directly to Cohort
            </Button>
          </div>
          <CohortManagement
            cohorts={cohorts}
            onCreateCohort={handleCreateCohort}
            onUpdateCohort={handleUpdateCohort}
            onSelectCohort={handleSelectCohort}
            onDeleteCohort={handleDeleteCohort}
            onPostToFeed={handlePostCohortToFeed}
            applicationCounts={applicationCounts}
          />
        </TabsContent>

        {/* Applications Tab */}
        <TabsContent value="applications">
          {cohorts.length === 0 ? (
            <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">Create a cohort first to view applications.</p>
              </CardContent>
            </Card>
          ) : (
            <SFHApplicationsViewer cohorts={cohorts} onRefresh={fetchData} refreshKey={refreshKey} />
          )}
        </TabsContent>

        {/* Portfolio Tab */}
        <TabsContent value="portfolio">
          {cohorts.length === 0 ? (
            <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No cohorts yet. Create a cohort to start building your portfolio.</p>
              </CardContent>
            </Card>
          ) : (
            <SFHPortfolio cohorts={cohorts} />
          )}
        </TabsContent>
      </Tabs>

      {/* Direct Enrollment Dialog */}
      <AddStartupToPortfolioDialog
        open={addStartupOpen}
        onOpenChange={setAddStartupOpen}
        cohorts={cohorts.map(c => ({ id: c.id, name: c.name }))}
        onStartupAdded={() => { fetchData(); setAddStartupOpen(false); }}
        isAlumniMode={false}
      />

      {/* Cohort Detail Sheet */}
      <Sheet open={cohortSheetOpen} onOpenChange={(open) => { setCohortSheetOpen(open); if (!open) setSelectedCohort(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="mb-6">
            <SheetTitle className="font-['Space_Grotesk'] tracking-wide">Cohort Details</SheetTitle>
            <SheetDescription>View and edit cohort settings</SheetDescription>
          </SheetHeader>
          {selectedCohort && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Cohort Name</Label>
                <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                  value={cohortEditData.name || ''}
                  onChange={e => setCohortEditData(p => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                  value={cohortEditData.description || ''}
                  onChange={e => setCohortEditData(p => ({ ...p, description: e.target.value }))}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={cohortEditData.status || 'upcoming'}
                  onValueChange={v => setCohortEditData(p => ({ ...p, status: v }))}
                >
                  <SelectTrigger className="bg-white/[0.03] border-white/10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="upcoming">Upcoming</SelectItem>
                    <SelectItem value="applications_open">Applications Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />Start Date</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    type="date"
                    value={cohortEditData.start_date?.split('T')[0] || ''}
                    onChange={e => setCohortEditData(p => ({ ...p, start_date: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />End Date</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    type="date"
                    value={cohortEditData.end_date?.split('T')[0] || ''}
                    onChange={e => setCohortEditData(p => ({ ...p, end_date: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />Application Deadline</Label>
                <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                  type="date"
                  value={cohortEditData.application_deadline?.split('T')[0] || ''}
                  onChange={e => setCohortEditData(p => ({ ...p, application_deadline: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Max Startups</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    type="number"
                    value={cohortEditData.max_startups ?? ''}
                    onChange={e => setCohortEditData(p => ({ ...p, max_startups: Number(e.target.value) }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Funding per Startup ($)</Label>
                  <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                    type="number"
                    value={cohortEditData.funding_per_startup ?? ''}
                    onChange={e => setCohortEditData(p => ({ ...p, funding_per_startup: e.target.value ? Number(e.target.value) : null }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Equity Percentage (%)</Label>
                <Input className="bg-white/[0.03] border-white/10 focus:border-[#00E5FF]/50"
                  type="number"
                  value={cohortEditData.equity_percentage ?? ''}
                  onChange={e => setCohortEditData(p => ({ ...p, equity_percentage: e.target.value ? Number(e.target.value) : null }))}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <Button className="flex-1" onClick={handleSaveCohort} disabled={cohortSaving}>
                  {cohortSaving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Changes
                </Button>
                <Button variant="outline" onClick={() => { setCohortSheetOpen(false); setSelectedCohort(null); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

// Applications viewer for SFH cohorts
const SFHApplicationsViewer = ({ cohorts, onRefresh, refreshKey }: { cohorts: Cohort[]; onRefresh: () => void; refreshKey: number }) => {
  const { toast } = useToast();
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any | null>(null);
  const [cohortFilter, setCohortFilter] = useState<string>('all');
  const [revenueFilter, setRevenueFilter] = useState<string>('all');
  const [revCategory, setRevCategory] = useState<string>('not_reviewed');
  const [revNote, setRevNote] = useState<string>('');
  const [revRank, setRevRank] = useState<string>('');
  const [savingRevenue, setSavingRevenue] = useState(false);

  // Keep the revenue editor in sync with the application opened in the review sheet.
  useEffect(() => {
    if (selected && selected.source === 'public') {
      setRevCategory(selected.revenue_category || 'not_reviewed');
      setRevNote(selected.revenue_note || '');
      setRevRank(selected.revenue_rank != null ? String(selected.revenue_rank) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const saveRevenueCategory = async () => {
    if (!selected || selected.source !== 'public') return;
    setSavingRevenue(true);
    const updates = {
      revenue_category: revCategory,
      revenue_note: revNote.trim() || null,
      revenue_rank: revCategory === 'revenue_generating' && revRank ? parseInt(revRank, 10) : null,
      has_revenue: revCategory === 'revenue_generating',
    };
    const { error } = await supabase
      .from('public_cohort_applications')
      .update(updates)
      .eq('id', selected.id);
    setSavingRevenue(false);
    if (error) {
      toast({ title: 'Error saving revenue category', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Revenue category saved' });
    setApplications(prev => prev.map(a => a.id === selected.id ? { ...a, ...updates } : a));
    setSelected((s: any) => (s ? { ...s, ...updates } : s));
  };
  const [sendingInviteFor, setSendingInviteFor] = useState<string | null>(null);

  const sendInterviewInvite = async (app: any) => {
    const email = (app.email || '').trim();
    if (!email) {
      toast({ title: 'No email on this application', description: 'Cannot send the interview invite.', variant: 'destructive' });
      return;
    }
    setSendingInviteFor(app.id);
    try {
      const { error } = await supabase.functions.invoke('send-mvp-interview-invite', {
        body: { email, name: app.founder_name || app.companies?.name || 'Founder' },
      });
      if (error) throw error;
      toast({ title: '✅ Interview invite sent', description: `Delivered to ${email}` });
      if (app.status === 'pending' || app.status === 'under_review') {
        await updateStatus(app.id, 'interview_scheduled', app.source);
      }
    } catch (err: any) {
      toast({ title: 'Could not send invite', description: err.message, variant: 'destructive' });
    } finally {
      setSendingInviteFor(null);
    }
  };

  const [sendingFinalNoticeFor, setSendingFinalNoticeFor] = useState<string | null>(null);

  const sendFinalNotice = async (app: any) => {
    const email = (app.email || '').trim();
    if (!email) {
      toast({ title: 'No email on this application', description: 'Cannot send the final notice.', variant: 'destructive' });
      return;
    }
    setSendingFinalNoticeFor(app.id);
    try {
      const deadline = new Date(Date.now() + 72 * 60 * 60 * 1000)
        .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const { error } = await supabase.functions.invoke('send-notification-email', {
        body: {
          to: email,
          title: `Final notice: ${app.companies?.name || app.startup_name || 'Your startup'} — confirm your MVP Program seat`,
          recipientName: app.founder_name || app.companies?.name || 'Founder',
          type: 'final-notice',
          message: `Your startup was accepted into ${app.accelerator_cohorts?.name || 'the MVP Program'}, but we still have no record of your registration. Confirm by ${deadline} or your place will be released to the next startup on the waitlist. Build your product at a fraction of the usual cost with an engineering and design team, mentorship, and our global network. Confirm your seat: https://startupfactoryhub.com/mvp-program. If cost is holding you back, contact info@startupfactoryhub.com about financial support.`,
        },
      });
      if (error) throw error;
      toast({ title: '⚠️ Final notice sent', description: `Delivered to ${email}` });
    } catch (err: any) {
      toast({ title: 'Could not send final notice', description: err.message, variant: 'destructive' });
    } finally {
      setSendingFinalNoticeFor(null);
    }
  };

  useEffect(() => {
    const fetchApps = async () => {
      setLoading(true);
      const cohortIds = cohorts.map(c => c.id);
      const cohortNames: Record<string, string> = {};
      cohorts.forEach(c => { cohortNames[c.id] = c.name; });

      const [{ data: memberApps }, { data: publicApps }] = await Promise.all([
        supabase
          .from('cohort_applications')
          .select(`
            *,
            companies (id, name, industry, logo_url),
            accelerator_cohorts (name)
          `)
          .in('cohort_id', cohortIds)
          .order('applied_at', { ascending: false }),
        supabase
          .from('public_cohort_applications')
          .select('*')
          .in('cohort_id', cohortIds)
          .order('applied_at', { ascending: false }),
      ]);

      const normalizedPublic = (publicApps || []).map((a: any) => ({
        ...a,
        source: 'public',
        companies: { name: a.startup_name, industry: a.industry, logo_url: null },
        accelerator_cohorts: { name: cohortNames[a.cohort_id] || 'Cohort' },
      }));

      const merged = [
        ...(memberApps || []).map((a: any) => ({ ...a, source: 'member' })),
        ...normalizedPublic,
      ].sort((a, b) => new Date(b.applied_at || 0).getTime() - new Date(a.applied_at || 0).getTime());

      setApplications(merged);
      setLoading(false);
    };
    fetchApps();
  }, [cohorts, refreshKey]);

  // Sends the acceptance email with the Stripe payment link for the program cost.
  const sendAcceptanceEmail = async (app: any) => {
    const email = (app?.email || '').trim();
    if (!email) {
      toast({ title: 'Accepted, but no email on file', description: 'Payment link email was not sent.', variant: 'destructive' });
      return;
    }
    try {
      const { error } = await supabase.functions.invoke('send-mvp-acceptance-email', {
        body: {
          email,
          name: app.founder_name || app.companies?.name || 'Founder',
          startupName: app.companies?.name || app.startup_name || 'Your startup',
          cohortName: app.accelerator_cohorts?.name || 'MVP Program',
          applicationId: app.id,
        },
      });
      if (error) throw error;
      toast({ title: '✅ Acceptance email sent', description: `Payment link delivered to ${email}` });
    } catch (err: any) {
      toast({ title: 'Could not send acceptance email', description: err.message, variant: 'destructive' });
    }
  };

  const updateStatus = async (appId: string, status: string, source: string) => {
    const table = source === 'public' ? 'public_cohort_applications' : 'cohort_applications';
    const { error } = await supabase
      .from(table as any)
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq('id', appId);
    if (error) { toast({ title: 'Error updating status', variant: 'destructive' }); return; }
    toast({ title: `Application ${status}` });
    setApplications(prev => prev.map(a => a.id === appId ? { ...a, status } : a));
    if (status === 'accepted') {
      const app = applications.find(a => a.id === appId);
      if (app) await sendAcceptanceEmail(app);
    }
    onRefresh();
  };



  if (loading) return <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" /></div>;

  if (applications.length === 0) {
    return (
      <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
        <CardContent className="py-12 text-center">
          <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No applications yet.</p>
        </CardContent>
      </Card>
    );
  }

  const statusColors: Record<string, string> = {
    pending: 'secondary',
    under_review: 'outline',
    accepted: 'default',
    rejected: 'destructive',
    waitlist: 'outline',
    interview_scheduled: 'outline',
  };

  const detailFields: { label: string; key: string; link?: 'url' | 'email' }[] = [
    { label: 'Startup', key: 'startup_name' },
    { label: 'Founder', key: 'founder_name' },
    { label: 'Email', key: 'email', link: 'email' },
    { label: 'Phone', key: 'phone' },
    { label: 'Industry', key: 'industry' },
    { label: 'Stage', key: 'stage' },
    { label: 'Website', key: 'website', link: 'url' },
    { label: 'Pitch deck', key: 'pitch_deck_url', link: 'url' },
    { label: 'Video pitch', key: 'video_pitch_url', link: 'url' },
    { label: 'Why applying', key: 'why_applying' },
    { label: 'Reviewer notes', key: 'reviewer_notes' },
  ];

  const categoryOrder = (app: any) => REVENUE_CATEGORY_META[app.revenue_category]?.order ?? 99;

  const visibleApps = applications
    .filter(app => cohortFilter === 'all' || app.cohort_id === cohortFilter)
    .filter(app => revenueFilter === 'all' || (app.source === 'public' && app.revenue_category === revenueFilter))
    .sort((a, b) => {
      if (cohortFilter === IGNITION_COHORT_ID) {
        // Inside Ignition: Revenue Generating first (by verified rank), then Paying Traction,
        // Claimed – Not Verified, Not Reviewed, No Revenue — founder order 2026-12-28.
        const byCategory = categoryOrder(a) - categoryOrder(b);
        if (byCategory !== 0) return byCategory;
        const byRank = (a.revenue_rank ?? 999) - (b.revenue_rank ?? 999);
        if (byRank !== 0) return byRank;
      }
      return new Date(b.applied_at || 0).getTime() - new Date(a.applied_at || 0).getTime();
    });

  const ignitionCategoryCounts = applications
    .filter(app => app.cohort_id === IGNITION_COHORT_ID && app.source === 'public')
    .reduce((acc: Record<string, number>, app) => {
      const key = app.revenue_category || 'not_reviewed';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

  return (
    <div className="space-y-3">
      {/* Filters: cohort + revenue category */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={cohortFilter} onValueChange={setCohortFilter}>
          <SelectTrigger className="w-[240px] bg-[#0A1418] border-cyan-400/15">
            <SelectValue placeholder="All cohorts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All cohorts ({applications.length})</SelectItem>
            {cohorts.map(c => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} ({applications.filter(a => a.cohort_id === c.id).length})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={revenueFilter} onValueChange={setRevenueFilter}>
          <SelectTrigger className="w-[240px] bg-[#0A1418] border-cyan-400/15">
            <SelectValue placeholder="All revenue categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All revenue categories</SelectItem>
            {REVENUE_CATEGORY_OPTIONS.map(o => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {cohortFilter === IGNITION_COHORT_ID && (
          <div className="flex flex-wrap gap-1.5">
            {REVENUE_CATEGORY_OPTIONS.map(o => (
              <Badge key={o.value} variant="outline" className={`font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider ${REVENUE_CATEGORY_META[o.value].badgeClass}`}>
                {o.label}: {ignitionCategoryCounts[o.value] || 0}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {visibleApps.length === 0 && (
        <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
          <CardContent className="py-12 text-center">
            <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No applications match the current filters.</p>
          </CardContent>
        </Card>
      )}

      {visibleApps.map(app => (
        <Card key={app.id} className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="h-10 w-10 rounded-md bg-white/[0.04] flex items-center justify-center shrink-0">
              {app.companies?.logo_url
                ? <img src={app.companies.logo_url} alt={app.companies?.name} className="h-10 w-10 rounded-md object-cover" />
                : <Building2 className="h-5 w-5 text-muted-foreground" />
              }
            </div>
            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setSelected(app)}>
              <p className="font-medium">{app.companies?.name || app.startup_name || 'Unknown Startup'}</p>
              <p className="text-sm text-muted-foreground truncate">
                {app.accelerator_cohorts?.name} · {app.applied_at ? new Date(app.applied_at).toLocaleDateString() : '—'}
                {app.source === 'public' && app.email ? ` · ${app.founder_name || ''} ${app.email}` : ''}
              </p>
              {app.source === 'public' && app.revenue_note && (
                <p className="text-xs text-emerald-300/90 truncate mt-0.5">{app.revenue_note}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {app.source === 'public' && (
                <Badge variant="outline" className="font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">Public link</Badge>
              )}
              {app.source === 'public' && app.revenue_category && REVENUE_CATEGORY_META[app.revenue_category] && (
                <Badge variant="outline" className={`font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider ${REVENUE_CATEGORY_META[app.revenue_category].badgeClass}`}>
                  {app.revenue_category === 'revenue_generating' ? '✓ ' : ''}{REVENUE_CATEGORY_META[app.revenue_category].label}
                </Badge>
              )}
              <Badge variant={(statusColors[app.status] || 'secondary') as any} className="font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">
                {(app.status || 'pending').replace('_', ' ')}
              </Badge>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setSelected(app)}>
                <FileText className="h-3 w-3 mr-1" /> Review
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={sendingInviteFor === app.id || !app.email}
                title={app.email ? `Send "We reviewed your application" interview invite to ${app.email}` : 'No email on this application'}
                onClick={() => sendInterviewInvite(app)}
              >
                {sendingInviteFor === app.id
                  ? <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  : <Mail className="h-3 w-3 mr-1" />}
                Interview Invite
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-[#FF3D6E]/40 text-[#FF3D6E] hover:bg-[#FF3D6E]/10"
                disabled={sendingFinalNoticeFor === app.id || !app.email}
                title={app.email ? `Send final notice — spot expires in 72h — to ${app.email}` : 'No email on this application'}
                onClick={() => sendFinalNotice(app)}
              >
                {sendingFinalNoticeFor === app.id
                  ? <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  : <AlertTriangle className="h-3 w-3 mr-1" />}
                Final Notice
              </Button>
              {app.status === 'pending' || app.status === 'under_review' ? (
                <>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(app.id, 'accepted', app.source)}>
                    <CheckCircle className="h-3 w-3 mr-1" /> Accept
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(app.id, 'rejected', app.source)}>
                    <XCircle className="h-3 w-3 mr-1" /> Reject
                  </Button>
                </>
              ) : null}

            </div>
          </CardContent>
        </Card>
      ))}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto bg-background backdrop-blur-none">
          <SheetHeader>
            <SheetTitle className="font-['Space_Grotesk'] tracking-wide">{selected?.companies?.name || selected?.startup_name || 'Application'}</SheetTitle>
            <SheetDescription>
              {selected?.accelerator_cohorts?.name} · {selected?.applied_at ? new Date(selected.applied_at).toLocaleString() : '—'}
            </SheetDescription>
          </SheetHeader>

          {selected && (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant={(statusColors[selected.status] || 'secondary') as any} className="font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">
                  {(selected.status || 'pending').replace('_', ' ')}
                </Badge>
                {selected.source === 'public' && <Badge variant="outline" className="font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">Public link</Badge>}
              </div>

              {selected.source === 'public' && (
                <div className="space-y-3 rounded-md border border-cyan-400/15 bg-white/[0.02] p-3">
                  <p className="font-['JetBrains_Mono'] uppercase tracking-[0.18em] text-[10px] text-[#4E7A73]">Revenue — deck verified</p>
                  <div className="space-y-1">
                    <Label>Category</Label>
                    <Select value={revCategory} onValueChange={setRevCategory}>
                      <SelectTrigger className="bg-white/[0.03] border-white/10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {REVENUE_CATEGORY_OPTIONS.map(o => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Revenue figure (exactly as the deck states it)</Label>
                    <Input className="bg-white/[0.03] border-white/10"
                      value={revNote}
                      onChange={e => setRevNote(e.target.value)}
                      placeholder='e.g. $67K total revenue Jan–Dec 2026'
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Rank (Revenue Generating only, 1 = highest)</Label>
                    <Input className="bg-white/[0.03] border-white/10"
                      type="number"
                      value={revRank}
                      onChange={e => setRevRank(e.target.value)}
                      placeholder="—"
                    />
                  </div>
                  <Button size="sm" onClick={saveRevenueCategory} disabled={savingRevenue}>
                    {savingRevenue ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                    Save revenue category
                  </Button>
                  {revCategory === 'revenue_generating' && (
                    <p className="text-xs text-emerald-300">✓ This startup carries the “Revenue Generating” check on its company profile once claimed.</p>
                  )}
                </div>
              )}

              {detailFields.map(f => {
                const value = selected[f.key] ?? (f.key === 'startup_name' ? selected.companies?.name : null);
                if (!value) return null;
                return (
                  <div key={f.key} className="space-y-1">
                    <p className="font-['JetBrains_Mono'] uppercase tracking-[0.18em] text-[10px] text-[#4E7A73]">{f.label}</p>
                    {f.link === 'url' ? (
                      <a href={value} target="_blank" rel="noreferrer" className="text-sm text-primary break-all underline">{value}</a>
                    ) : f.link === 'email' ? (
                      <a href={`mailto:${value}`} className="text-sm text-primary break-all underline">{value}</a>
                    ) : (
                      <p className="text-sm whitespace-pre-wrap break-words">{String(value)}</p>
                    )}
                  </div>
                );
              })}

              {selected.application_answers && (
                <div className="space-y-1">
                  <p className="font-['JetBrains_Mono'] uppercase tracking-[0.18em] text-[10px] text-[#4E7A73]">Answers</p>
                  <pre className="text-xs whitespace-pre-wrap break-words bg-white/[0.03] rounded-md p-3">
                    {JSON.stringify(selected.application_answers, null, 2)}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={sendingInviteFor === selected.id || !selected.email}
                  onClick={() => sendInterviewInvite(selected)}
                >
                  {sendingInviteFor === selected.id
                    ? <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    : <Mail className="h-4 w-4 mr-1" />}
                  Send Interview Invite
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#FF3D6E]/40 text-[#FF3D6E] hover:bg-[#FF3D6E]/10"
                  disabled={sendingFinalNoticeFor === selected.id || !selected.email}
                  onClick={() => sendFinalNotice(selected)}
                >
                  {sendingFinalNoticeFor === selected.id
                    ? <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    : <AlertTriangle className="h-4 w-4 mr-1" />}
                  Final Notice
                </Button>
                <Button size="sm" onClick={() => { updateStatus(selected.id, 'accepted', selected.source); setSelected(null); }}>
                  <CheckCircle className="h-4 w-4 mr-1" /> Accept
                </Button>
                <Button size="sm" variant="outline" onClick={() => { updateStatus(selected.id, 'under_review', selected.source); setSelected(null); }}>
                  Mark under review
                </Button>
                <Button size="sm" variant="destructive" onClick={() => { updateStatus(selected.id, 'rejected', selected.source); setSelected(null); }}>
                  <XCircle className="h-4 w-4 mr-1" /> Reject
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};



const SFHPortfolio = ({ cohorts }: { cohorts: Cohort[] }) => {
  const [startups, setStartups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPortfolio = async () => {
      const cohortIds = cohorts.map(c => c.id);
      const { data } = await supabase
        .from('cohort_startups')
        .select(`
          *,
          companies (id, name, industry, stage, logo_url, website),
          accelerator_cohorts (name, status)
        `)
        .in('cohort_id', cohortIds)
        .order('joined_at', { ascending: false });
      setStartups(data || []);
      setLoading(false);
    };
    if (cohorts.length > 0) fetchPortfolio();
    else setLoading(false);
  }, [cohorts]);

  if (loading) return <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" /></div>;

  if (startups.length === 0) {
    return (
      <Card className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
        <CardContent className="py-12 text-center">
          <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No startups in the portfolio yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {startups.map(s => (
        <Card key={s.id} className="bg-[#0A1418] border border-cyan-400/15 rounded-md">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="h-10 w-10 rounded-md bg-white/[0.04] flex items-center justify-center shrink-0">
              {s.companies?.logo_url
                ? <img src={s.companies.logo_url} alt={s.companies?.name} className="h-10 w-10 rounded-md object-cover" />
                : <Building2 className="h-5 w-5 text-muted-foreground" />
              }
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium">{s.external_company_name || s.companies?.name || 'Unknown'}</p>
              <p className="text-sm text-muted-foreground">{s.companies?.industry || s.external_company_industry || '—'} · {s.accelerator_cohorts?.name}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">{s.current_stage || s.companies?.stage || 'Active'}</Badge>
              {s.payment_status && (
                <Badge variant={s.payment_status === 'completed' ? 'default' : 'secondary'} className="font-['JetBrains_Mono'] uppercase text-[10px] tracking-wider">
                  {s.payment_status}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default SFHAcceleratorManager;
