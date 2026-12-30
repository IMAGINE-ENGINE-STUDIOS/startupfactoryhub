import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import UpdateAvailableBubble from "@/components/UpdateAvailableBubble";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import RouteSeo from "@/components/seo/RouteSeo";
import ScrollToTop from "@/components/ScrollToTop";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import ErrorBoundary from "./components/ErrorBoundary";
import { useWebsiteVisitorTracking } from "./hooks/useWebsiteVisitorTracking";
import ViewportPersistence from "./hooks/useViewportPersistence";
import CampaignClickTracking from "./hooks/useCampaignClickTracking";

// Lazy load heavy always-on widgets so the initial bundle stays small
const BuyCreditsDialog = lazy(() => import("./components/BuyCreditsDialog"));
const FloatingChat = lazy(() => import("./components/FloatingChat"));
const ImagineEngineStudioPage = lazy(() => import("./imagine-studio/pages/ImagineEngineStudioPage"));
const StudioProjectsPage = lazy(() => import("@/imagine-studio/pages/StudioProjectsPage"));
const InteractiveTour = lazy(() => import("./components/InteractiveTour"));
const Tracker = lazy(() => import("./components/Tracker"));
const DJAudioEngine = lazy(() => import("./components/dj/DJAudioEngine"));
import Index from "./pages/Index";
const Auth = lazy(() => import("./pages/Auth"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ProfileSetup = lazy(() => import("./pages/ProfileSetup"));
const DashboardRouter = lazy(() => import("./components/DashboardRouter"));

// Code-split heavy pages
const Tools = lazy(() => import("./pages/Tools"));
const ConnectGoogle = lazy(() => import("./pages/ConnectGoogle"));
const PrototypeStudioPage = lazy(() => import("./pages/PrototypeStudioPage"));
const LightPaper = lazy(() => import("./pages/LightPaper"));
const Guidelines = lazy(() => import("./pages/Guidelines"));
const PublicInternshipApplication = lazy(() => import("./pages/PublicInternshipApplication"));
const PublicJobApplicationPage = lazy(() => import("./pages/PublicJobApplicationPage"));
const AcceptInvitation = lazy(() => import("./pages/AcceptInvitation"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const CodeOfConduct = lazy(() => import("./pages/CodeOfConduct"));
const CookiePolicy = lazy(() => import("./pages/CookiePolicy"));
const About = lazy(() => import("./pages/About"));
const StartupFactory = lazy(() => import("./pages/StartupFactory"));
const InvestorOnePager = lazy(() => import("./pages/InvestorOnePager"));
const LMSpace = lazy(() => import("./pages/LMSpace"));
const InvestorDataRoom = lazy(() => import("./pages/InvestorDataRoom"));
const SharedDataRoom = lazy(() => import("./pages/SharedDataRoom"));
const NewsletterBlog = lazy(() => import("./pages/NewsletterBlog"));
const News = lazy(() => import("./pages/News"));
const NewsArticle = lazy(() => import("./pages/NewsArticle"));
const NewsletterEdition = lazy(() => import("./pages/NewsletterEdition"));
const Sponsorship = lazy(() => import("./pages/Sponsorship"));
const PublicCohortApplication = lazy(() => import("./pages/PublicCohortApplication"));
const Marketing = lazy(() => import("./pages/Marketing"));
const LinkedInReturn = lazy(() => import("./pages/LinkedInReturn"));
const Ignition = lazy(() => import("./pages/Ignition"));
const Invoice = lazy(() => import("./pages/Invoice"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const CorporatePartners = lazy(() => import("./pages/CorporatePartners"));
const JoinAsMentor = lazy(() => import("./pages/JoinAsMentor"));
const JoinAsAdvisor = lazy(() => import("./pages/JoinAsAdvisor"));
const JapanAccelerator = lazy(() => import("./pages/JapanAccelerator"));
const PublicEventRegistration = lazy(() => import("./pages/PublicEventRegistration"));
const PublicResources = lazy(() => import("./pages/PublicResources"));
const Deck = lazy(() => import("./pages/Deck"));
const UseOfFunds = lazy(() => import("./pages/UseOfFunds"));
const DeckPublic = lazy(() => import("./pages/DeckPublic"));
const Hubs = lazy(() => import("./pages/Hubs"));
const HubsLab = lazy(() => import("./pages/HubsLab"));
const PublicHubApplication = lazy(() => import("./pages/PublicHubApplication"));
const MVPProgram = lazy(() => import("./pages/MVPProgram"));
const EquityProgram = lazy(() => import("./pages/EquityProgram"));
const ImagineEngine = lazy(() => import("./pages/ImagineEngine"));
const ImagineEngineAdmin = lazy(() => import("./pages/ImagineEngineAdmin"));
const DemoAccounts = lazy(() => import("./pages/DemoAccounts"));
const LiveVideo = lazy(() => import("./pages/LiveVideo"));
const BuildWeek = lazy(() => import("./pages/BuildWeek"));
const Merch = lazy(() => import("./pages/Merch"));
const BuildWeekEvent = lazy(() => import("./pages/BuildWeekEvent"));
const BuildWeekProject = lazy(() => import("./pages/BuildWeekProject"));
const AcceleratedFundraising = lazy(() => import("./pages/AcceleratedFundraising"));
const BasicPlanBrochure = lazy(() => import("./pages/BasicPlanBrochure"));
const MembersClub = lazy(() => import("./pages/MembersClub"));
const Messages = lazy(() => import("./pages/Messages"));
const InvestorPlanBrochure = lazy(() => import("./pages/InvestorPlanBrochure"));
const InvestIgnition = lazy(() => import("./pages/InvestIgnition"));
const EmailTemplates = lazy(() => import("./pages/EmailTemplates"));
const DistrictDashboard = lazy(() => import("./pages/DistrictDashboard"));
const DistrictsLab = lazy(() => import("./pages/DistrictsLab"));
const PlazaPage = lazy(() => import("./imagine-studio/pages/PlazaPage"));
const OfficePage = lazy(() => import("./imagine-studio/pages/OfficePage"));
const PublicUserPage = lazy(() => import("./pages/PublicUserPage"));
const ReferralProgram = lazy(() => import("./pages/ReferralProgram"));
const ReferralRedirect = lazy(() => import("./pages/ReferralRedirect"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate"));
const InstallApp = lazy(() => import("./pages/InstallApp"));
const OfficialMentorInvite = lazy(() => import("./pages/OfficialMentorInvite"));
const OfficialProgram = lazy(() => import("./pages/OfficialProgram"));
const FourDMap = lazy(() => import("./pages/4DMap"));
const ArtemisWatchParty = lazy(() => import("./pages/ArtemisWatchParty"));
const PeaceAR = lazy(() => import("./pages/PeaceAR"));
const PublicBooking = lazy(() => import("./pages/PublicBooking"));
const HotDealsPortal = lazy(() => import("./pages/HotDealsPortal"));
const HotDealsFeedbackPage = lazy(() => import("./pages/HotDealsFeedbackPage"));
const Brochure = lazy(() => import("./pages/Brochure"));
const BrochureES = lazy(() => import("./pages/BrochureES"));
const BrochureAcademia = lazy(() => import("./pages/BrochureAcademia"));
const Certification = lazy(() => import("./pages/Certification"));
const RicardoFontCV = lazy(() => import("./pages/RicardoFontCV"));
const KhaliaPadillaCV = lazy(() => import("./pages/KhaliaPadillaCV"));
const ARWorld = lazy(() => import("./pages/ARWorld"));

const Elevator = lazy(() => import("./pages/Elevator"));
const InternMigration = lazy(() => import("./pages/InternMigration"));
const InternActivate = lazy(() => import("./pages/InternActivate"));
const WTCPartnership = lazy(() => import("./pages/WTCPartnership"));

const BDVBrochure = lazy(() => import("./pages/BDVBrochure"));
const CONAEBrochure = lazy(() => import("./pages/CONAEBrochure"));
const IgnitionStartupsBrochure = lazy(() => import("./pages/IgnitionStartupsBrochure"));
const IgnitionInvestorsBrochure = lazy(() => import("./pages/IgnitionInvestorsBrochure"));
const AcceleratorBrochure = lazy(() => import("./pages/AcceleratorBrochure"));
const SponsorsBrochure = lazy(() => import("./pages/SponsorsBrochure"));
const CorporateBrochure = lazy(() => import("./pages/corporate/CorporateBrochure"));
const ApexBrochure = lazy(() => import("./pages/ApexBrochure"));
const EcosystemPartnersBrochure = lazy(() => import("./pages/EcosystemPartnersBrochure"));
const StudioBrochure = lazy(() => import("./pages/StudioBrochure"));
const BrochureStudio = lazy(() => import("./components/brochure-studio/BrochureStudio"));
const MVPBrochure = lazy(() => import("./pages/MVPBrochure"));
const SociosBrochure = lazy(() => import("./pages/SociosBrochure"));
const WTCBrochure = lazy(() => import("./pages/WTCBrochure"));
const KPIs = lazy(() => import("./pages/KPIs"));
const LongTermVision = lazy(() => import("./pages/LongTermVision"));
const StartupFactoryResponsibilities = lazy(() => import("./pages/StartupFactoryResponsibilities"));
const VenezuelaRebuild = lazy(() => import("./pages/VenezuelaRebuild"));
const Emergency = lazy(() => import("./pages/Emergency"));
const Financials = lazy(() => import("./pages/Financials"));
const SignHub = lazy(() => import("./pages/SignHub"));
const SignDocument = lazy(() => import("./pages/SignDocument"));
const SignStudio = lazy(() => import("./pages/SignStudio"));
const SignFileEditor = lazy(() => import("./pages/SignFileEditor"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
      // Never refetch / re-render data just because the user switched tabs or windows.
      // The app must persist its state when the user comes back from another tab.
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

// Loading component for Suspense
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
  </div>
);

const WebsiteTracker = () => {
  useWebsiteVisitorTracking();
  return null;
};

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
        <LanguageProvider>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <UpdateAvailableBubble />
              <BrowserRouter
                future={{
                  v7_startTransition: true,
                  v7_relativeSplatPath: true,
                }}
              >
                <Suspense fallback={<PageLoader />}>
                  <RouteSeo />
                  <ScrollToTop />
                  <Routes>
                    {/* Build Week takeover (founder order 2026-12-14): for the
                        event week the home page IS the Build Week portal. The
                        landing page is preserved untouched at /home — moving it
                        back to / after the event is a one-line revert. */}
                    <Route path="/" element={<Index />} />
                    <Route path="/home" element={<Index />} />
                    <Route path="/imagine-studio" element={<ImagineEngineStudioPage />} />
              <Route path="/imagine-studio/rig-room" element={<ImagineEngineStudioPage />} />
              <Route path="/locomotion" element={<ImagineEngineStudioPage />} />
                    <Route path="/imagine-studio/:id" element={<ImagineEngineStudioPage />} />
                    <Route path="/level/:id" element={<ImagineEngineStudioPage />} />
                    <Route path="/levels" element={<StudioProjectsPage />} />
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/verify-certificate/:certificateId" element={<VerifyCertificate />} />
                    <Route path="/profile-setup" element={<ProfileSetup />} />
                    <Route path="/dashboard" element={<DashboardRouter />} />
                    <Route path="/tools" element={<Tools />} />
                    <Route path="/connect/google" element={<ConnectGoogle />} />
                    <Route path="/lightpaper" element={<LightPaper />} />
                    <Route path="/guidelines" element={<Guidelines />} />
                    <Route path="/jobs/:jobId/apply" element={<PublicJobApplicationPage />} />
                    <Route path="/internships/:internshipId/apply" element={<PublicInternshipApplication />} />
                    <Route path="/accept-invitation" element={<AcceptInvitation />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="/terms-of-service" element={<TermsOfService />} />
                    <Route path="/cookie-policy" element={<CookiePolicy />} />
                    <Route path="/code-of-conduct" element={<CodeOfConduct />} />
                    <Route path="/startup-factory" element={<StartupFactory />} />
                    <Route path="/onepager" element={<InvestorOnePager />} />
                    <Route path="/LMSpace" element={<LMSpace />} />
                    <Route path="/LMSapce" element={<LMSpace />} />
                    <Route path="/lmspace" element={<LMSpace />} />
                    <Route path="/data-room" element={<InvestorDataRoom />} />
                    <Route path="/data-room/shared/:token" element={<SharedDataRoom />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/blog" element={<NewsletterBlog />} />
                    <Route path="/newsletter" element={<NewsletterBlog />} />
                    <Route path="/news" element={<News />} />
                    <Route path="/news/:slug" element={<NewsArticle />} />
                    <Route path="/blog/:slug" element={<NewsletterEdition />} />
                    <Route path="/sponsorship" element={<Sponsorship />} />
                    <Route path="/cohorts/:cohortId/apply" element={<PublicCohortApplication />} />
                    <Route path="/marketing" element={<Marketing />} />
                    <Route path="/ignition" element={<Ignition />} />
                    <Route path="/invoice" element={<Invoice />} />
                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/partners" element={<CorporatePartners />} />
                    <Route path="/join/mentor" element={<JoinAsMentor />} />
                    <Route path="/join/advisor" element={<JoinAsAdvisor />} />
                    <Route path="/japan-accelerator" element={<JapanAccelerator />} />
                    <Route path="/events/:eventId/register" element={<PublicEventRegistration />} />
                    <Route path="/resources" element={<PublicResources />} />
                    <Route path="/deck" element={<Deck />} />
                    <Route path="/uof" element={<UseOfFunds />} />
                    <Route path="/overview" element={<DeckPublic />} />
                    <Route path="/hubs" element={<Hubs />} />
                    <Route path="/hubs-lab" element={<HubsLab />} />
                    <Route path="/hubs/apply" element={<PublicHubApplication />} />
                    <Route path="/mvp-program" element={<MVPProgram />} />
                    <Route path="/equity-program" element={<EquityProgram />} />
                    <Route path="/imagine-engine/admin" element={<ImagineEngineAdmin />} />
                    <Route path="/imagine-engine" element={<ImagineEngine />} />
                    <Route path="/demo" element={<DemoAccounts />} />
                    <Route path="/live-video" element={<LiveVideo />} />
                    <Route path="/merch" element={<Merch />} />
                    <Route path="/build-week" element={<BuildWeek />} />
                    <Route path="/build-week/:slug" element={<BuildWeekEvent />} />
                    <Route path="/build-week/:slug/teams/:teamId" element={<BuildWeekProject />} />
                    {/* Unified Marketing tool (founder 2026-11-01): Socialite lives
                        inside the admin Marketing Command Center (AutoPostingHub).
                        /socialite points at that same single surface — no second copy. */}
                    <Route path="/socialite" element={<Navigate to="/admin?tab=marketing" replace />} />
                    <Route path="/accelerated-fundraising" element={<AcceleratedFundraising />} />
                   <Route path="/linkedin/return" element={<LinkedInReturn />} />
                    <Route path="/emails" element={<EmailTemplates />} />
                    <Route path="/district/:districtId" element={<DistrictDashboard />} />
                    <Route path="/districts-lab" element={<DistrictsLab />} />
                    <Route path="/plaza" element={<PlazaPage />} />
                    <Route path="/office" element={<OfficePage />} />
                    <Route path="/u/:userId" element={<PublicUserPage />} />
                    <Route path="/referral" element={<ReferralProgram />} />
                    <Route path="/ref/:code" element={<ReferralRedirect />} />
                    <Route path="/install" element={<InstallApp />} />
                    <Route path="/official-mentor-invite" element={<OfficialMentorInvite />} />
                    <Route path="/official" element={<OfficialProgram />} />
                    <Route path="/4d-map" element={<FourDMap />} />
                    <Route path="/artemis-watch-party" element={<ArtemisWatchParty />} />
                    <Route path="/peacear" element={<PeaceAR />} />
                    <Route path="/peace-ar" element={<PeaceAR />} />
                    <Route path="/meet/:slug" element={<PublicBooking />} />
                    <Route path="/hot-deals-space" element={<HotDealsPortal />} />
                    <Route path="/hot-deals/feedback" element={<HotDealsFeedbackPage />} />
                    <Route path="/brochure" element={<Brochure />} />
                    <Route path="/brochurees" element={<BrochureES />} />
                    <Route path="/brochure-academia" element={<BrochureAcademia />} />
                    <Route path="/certifications" element={<Certification />} />
                    <Route path="/ricardo-font-cv" element={<RicardoFontCV />} />
                    <Route path="/khalia-padilla-cv" element={<KhaliaPadillaCV />} />
                    <Route path="/ar-world" element={<ARWorld />} />
                    
                    <Route path="/elevator" element={<Elevator />} />
                    <Route path="/admin/intern-migration" element={<InternMigration />} />
                    <Route path="/activate/:token" element={<InternActivate />} />
                    <Route path="/wtcpartnership" element={<WTCPartnership />} />
                    <Route path="/wtcbrochure" element={<WTCBrochure />} />
                    <Route path="/BDVbrochure" element={<BDVBrochure />} />
                    <Route path="/bdvbrochure" element={<BDVBrochure />} />
                    <Route path="/CONAEBrochure" element={<CONAEBrochure />} />
                    <Route path="/conaebrochure" element={<CONAEBrochure />} />
                    <Route path="/ignition-for-startups" element={<IgnitionStartupsBrochure />} />
                    <Route path="/ignition-for-investors" element={<IgnitionInvestorsBrochure />} />
                    <Route path="/forpartners" element={<AcceleratorBrochure />} />
                    <Route path="/forsponsors" element={<SponsorsBrochure />} />
                    <Route path="/forcorporate" element={<CorporateBrochure />} />
                    <Route path="/corporate-package" element={<CorporateBrochure />} />
                    <Route path="/apex" element={<ApexBrochure />} />
                    <Route path="/APEX" element={<ApexBrochure />} />
                    <Route path="/ecosystempartners" element={<EcosystemPartnersBrochure />} />
                    <Route path="/b/:slug" element={<StudioBrochure />} />
                    {/* Prototype Studio — in build, direct URL only; do not link publicly until the founder releases it to the Tools desk */}
                    <Route path="/prototype-studio" element={<PrototypeStudioPage />} />
                    <Route path="/acceleratorbrochure" element={<AcceleratorBrochure />} />
                     <Route path="/forstartups" element={<MVPBrochure />} />
                     {/* Internal simulation only — do not link publicly while the Basic Plan is in development */}
                     <Route path="/basic-plan" element={<BasicPlanBrochure />} />
                     <Route path="/membership" element={<BasicPlanBrochure />} />
                    <Route path="/memberships" element={<BasicPlanBrochure />} />
                     <Route path="/members-club" element={<MembersClub />} />
                     <Route path="/messages" element={<Messages />} />
                     <Route path="/inbox" element={<Navigate to="/messages" replace />} />
                     <Route path="/chat" element={<Navigate to="/messages" replace />} />
                     <Route path="/investor-plan" element={<InvestorPlanBrochure />} />
                     <Route path="/invest-ignition" element={<InvestIgnition />} />
                     <Route path="/investor-priority" element={<InvestorPlanBrochure />} />
                    <Route path="/parasocios" element={<SociosBrochure />} />
                    <Route path="/kpis" element={<KPIs />} />
                    <Route path="/vision" element={<LongTermVision />} />
                    <Route path="/startup-factory-responsibilities" element={<StartupFactoryResponsibilities />} />
                    <Route path="/venezuela-rebuild" element={<VenezuelaRebuild />} />
                    <Route path="/emergency" element={<Emergency />} />
                    <Route path="/financials" element={<Financials />} />
                    <Route path="/sign" element={<SignHub />} />

                    <Route path="/sign/studio" element={<SignStudio />} />
                    <Route path="/sign/:token" element={<SignDocument />} />
                    <Route path="/sign/:token/edit" element={<SignFileEditor />} />

                    <Route path="*" element={<NotFound />} />

                  </Routes>
                </Suspense>
                <Suspense fallback={null}><BrochureStudio /></Suspense>
                <WebsiteTracker />
                <ViewportPersistence />
                <CampaignClickTracking />
                <FloatingChat />
                <Suspense fallback={null}><BuyCreditsDialog /></Suspense>
                <InteractiveTour />
                <Tracker />
                <DJAudioEngine />
              </BrowserRouter>
            </TooltipProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;