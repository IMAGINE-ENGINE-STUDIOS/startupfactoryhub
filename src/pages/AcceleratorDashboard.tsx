import DashShell from '@/components/dash/DashShell';
import { useDashTab } from '@/components/dash/useDashTab';
import { useDashWaiting } from '@/components/dash/useDashHome';
import { useRefreshSchedule } from '@/components/dash/schedule/useSchedule';
import { useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import AcceleratorPortfolioTab from '@/components/dash/work/AcceleratorPortfolioTab';
import ApplicationsTab from '@/components/dash/work/ApplicationsTab';
import CohortsTab from '@/components/dash/work/CohortsTab';
import { useAccelerator } from '@/components/dash/work/useAccelerator';
import { useAuth } from '@/contexts/AuthContext';
import { useRealtime } from '@/hooks/useRealtime';
import AcceleratorSchedulePitchDialog from '@/components/accelerator/AcceleratorSchedulePitchDialog';

const AcceleratorDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useDashTab('accelerator');
  const refreshSchedule = useRefreshSchedule();
  const accelerator = useAccelerator(user?.id);
  const { base, applications, startups, refresh } = accelerator;
  const cohorts = base.data?.cohorts ?? [];
  const [applicationsOf, setApplicationsOf] = useState('all');

  // Real-time sync for portfolio and applications
  useRealtime({
    table: 'cohort_startups',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });

  useRealtime({
    table: 'cohort_applications',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });

  useRealtime({
    table: 'startup_mentor_assignments',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });

  useRealtime({
    table: 'startup_advisor_assignments',
    onInsert: () => refresh(),
    onUpdate: () => refresh(),
    onDelete: () => refresh()
  });
  const [schedulePitchDialogOpen, setSchedulePitchDialogOpen] = useState(false);
  const [selectedApplicationForPitch, setSelectedApplicationForPitch] = useState<any>(null);

  // From the platform and from the public page, as on the home page.
  const { data: waiting } = useDashWaiting(user?.id, 'accelerator');
  const pendingApplications = waiting?.find(w => w.key === 'dash.wApplications')?.n ?? 0;

  return (
    <>
      <DashShell role="accelerator" tab={activeTab} onSelect={setActiveTab} badges={{ applications: pendingApplications }} avatarUrl={base.data?.profile?.logo_url}>

          <TabsContent value="cohorts" className="mt-0">
            <CohortsTab
              data={accelerator}
              onSelect={setActiveTab}
              onApplications={(id) => {
                setApplicationsOf(id);
                setActiveTab('applications');
              }}
            />
          </TabsContent>

          <TabsContent value="applications" className="mt-0">
            <ApplicationsTab
              data={accelerator}
              cohort={applicationsOf}
              onCohort={setApplicationsOf}
              onPitch={(application) => {
                setSelectedApplicationForPitch(application);
                setSchedulePitchDialogOpen(true);
              }}
            />
          </TabsContent>

          <TabsContent value="portfolio" className="mt-0">
            <AcceleratorPortfolioTab data={accelerator} />
          </TabsContent>

      </DashShell>

      {/* Schedule Pitch Meeting Dialog */}
      <AcceleratorSchedulePitchDialog
        open={schedulePitchDialogOpen}
        onOpenChange={(open) => {
          setSchedulePitchDialogOpen(open);
          if (!open) setSelectedApplicationForPitch(null);
        }}
        portfolioStartups={startups.data ?? []}
        applications={(applications.data ?? []).flatMap((a) => a.row ?? [])}
        cohorts={cohorts}
        onPitchScheduled={refreshSchedule}
        preSelectedApplication={selectedApplicationForPitch}
      />
    </>
  );
};

export default AcceleratorDashboard;
