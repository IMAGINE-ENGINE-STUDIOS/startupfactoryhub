import BuildWeekGlobePanel from '@/components/build-week/BuildWeekGlobePanel';

const PublicResources = () => {
  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Founder order 2026-12-14: the Resources tab's globe is the Build
          Week globe now — the Cesium ParticipantGlobe with the 3D fleet
          standing on its home cities (see BuildWeekGlobePanel). */}
      <BuildWeekGlobePanel />
    </div>
  );
};

export default PublicResources;
