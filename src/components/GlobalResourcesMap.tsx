import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useResources, useResourceTypeCounts, Resource, ResourceType, JOURNEY_STEPS, JourneyStep, useUserBookmarks, useBookmarkResource, useRemoveBookmark } from '@/hooks/useResources';
import { buildShareUrl, shareOrCopy } from '@/lib/platformUrl';
import { loadMapView, attachMapViewPersistence } from '@/lib/mapViewportStore';

import { useMapTracking } from '@/hooks/useMapTracking';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { 
  Building2, 
  Beaker, 
  MapPin, 
  Gift, 
  Landmark, 
  RefreshCw, 
  Users, 
  DollarSign, 
  Rocket, 
  GraduationCap, 
  School, 
  Briefcase, 
  TrendingUp,
  Banknote,
  Search,
  ExternalLink,
  Navigation,
  Bookmark,
  Plus,
  X,
  Menu,
  ChevronRight,
  ChevronLeft,
  Pause,
  Play,
  Locate,
  Loader2,
  Mail,
  Radio,
  MapPinned,
  Home,
  CalendarDays,
  Clock,
  Users2,
  Globe2,
  Share2,
  Satellite,
  Map,
  Layers,
  Lock,
  Star,
  Earth,
  Mountain,
  CloudRain,
  EyeOff,
  Eye,
  Thermometer,
  Waves,
  Sun,
  Ship,
  Car,
  Camera,
  ShieldCheck,
  Building,
  Bus,
  Train,
  WifiOff,
  Download,
  Trash2,
  Check,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AddResourceDialog } from './AddResourceDialog';
import { TrackingSessionDialog } from './TrackingSessionDialog';
import { TrackingStatusIndicator } from './TrackingStatusIndicator';

import { UserTrackingMarkers } from './UserTrackingMarkers';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useUserRole } from '@/hooks/useUserRole';
import { useEventsForMap, MapEvent } from '@/hooks/useEventsForMap';
import { format } from 'date-fns';
import { useMembershipStatus } from '@/hooks/useMembershipStatus';
import { useRegusLocations, RegusFilters } from '@/hooks/useRegusLocations';
import { HubsWorkspaceCard } from '@/components/hubs/HubsWorkspaceCard';
import { HubsDetailPanel } from '@/components/hubs/HubsDetailPanel';
import { RegusBookingModal } from '@/components/hubs/RegusBookingModal';
import { Workspace, WorkspaceType } from '@/hooks/useHubsSearch';
import { useEarthIntelligence } from '@/hooks/useEarthIntelligence';
import { EarthViewportToolbar } from '@/components/earth/EarthViewportToolbar';
import { EarthLayerCard } from '@/components/earth/EarthLayerCard';
import { EarthCategorySection } from '@/components/earth/EarthCategorySection';
import { EarthLegendWidget } from '@/components/earth/EarthLegendWidget';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { useAISTracking } from '@/hooks/useAISTracking';
import { AISVesselLayer } from '@/components/hubs/AISVesselLayer';
import { AISVesselDetailCard } from '@/components/hubs/AISVesselDetailCard';
import { AISControlPanel } from '@/components/hubs/AISControlPanel';
import { useTrafficCameras, TrafficCamera } from '@/hooks/useTrafficCameras';
import { TrafficCameraPopup } from '@/components/earth/TrafficCameraPopup';
import { MapCommandCenter } from '@/components/earth/MapCommandCenter';
import { MapZoomControls } from '@/components/earth/MapZoomControls';
import { SessionPlaybackPanel } from '@/components/earth/SessionPlaybackPanel';
import { useRecordingSessions, RecordingSession } from '@/stores/useRecordingSessions';
import { useRealtimeVehicles, TransitVehicle } from '@/hooks/useRealtimeVehicles';
import { useTrafficSensors, TrafficSensor } from '@/hooks/useTrafficSensors';
import { useDigitalTwinBuildings } from '@/hooks/useDigitalTwinBuildings';
import { useMapRouting, RoutePoint } from '@/hooks/useMapRouting';
import { useMapFavorites } from '@/hooks/useMapFavorites';
import { useMapSearchHistory } from '@/hooks/useMapSearchHistory';
import { useMapRouteHistory } from '@/hooks/useMapRouteHistory';
import { useNavigationMemory } from '@/hooks/useNavigationMemory';
import { RouteSelectionSheet } from '@/components/earth/RouteSelectionSheet';
import { NavigationMode } from '@/components/earth/NavigationMode';
import { useOfflineMaps } from '@/hooks/useOfflineMaps';
import { mt } from '@/translations/map';
import { resourceText, type ResourceText } from '@/translations/resources';
mapboxgl.accessToken = 'pk.eyJ1IjoiaW1hZ2luZWVuZ2luZSIsImEiOiJjbWhlYWo5bTgwYzkyMmpxMno3ODdoZGt6In0.B66urpifKwsS7bltMqzaBQ';

type MapStyleType = 'default' | 'satellite' | 'satelliteStreets' | 'standard';

const MAP_STYLES: Record<MapStyleType, { url: string; label: string; icon: any }> = {
  default: { 
    url: 'mapbox://styles/imagineengine/cmhfkp1ie001d01qi2hyg82lp', 
    label: 'Globe', 
    icon: Globe2 
  },
  standard: {
    url: 'mapbox://styles/mapbox/standard',
    label: '3D Landmarks',
    icon: Building
  },
  satellite: { 
    url: 'mapbox://styles/mapbox/satellite-v9', 
    label: 'Satellite', 
    icon: Satellite 
  },
  satelliteStreets: { 
    url: 'mapbox://styles/mapbox/satellite-streets-v12', 
    label: 'Satellite + Streets', 
    icon: Map 
  },
};

// The icon tells the types apart; the color is the brand's.
const PIN = '#10b981';
const DEFAULT_RESOURCE_CONFIG: Record<ResourceType, { icon: any; color: string; label: string }> = {
  office: { icon: Building2, color: PIN, label: 'Office' },
  lab: { icon: Beaker, color: PIN, label: 'Laboratory' },
  venue: { icon: MapPin, color: PIN, label: 'Venue' },
  perk: { icon: Gift, color: PIN, label: 'Perk' },
  chamber_of_commerce: { icon: Landmark, color: PIN, label: 'Chamber' },
  technology_transfer: { icon: RefreshCw, color: PIN, label: 'Tech Transfer' },
  community: { icon: Users, color: PIN, label: 'Community' },
  government_grant: { icon: DollarSign, color: PIN, label: 'Gov Grant' },
  accelerator_incubator: { icon: Rocket, color: PIN, label: 'Accelerator' },
  university: { icon: School, color: PIN, label: 'University' },
  coworking: { icon: Briefcase, color: PIN, label: 'Coworking' },
  investor_network: { icon: TrendingUp, color: PIN, label: 'Investor Net' },
  human_capital: { icon: Users, color: PIN, label: 'Human Capital' },
  event: { icon: CalendarDays, color: PIN, label: 'Events' },
  banking: { icon: Banknote, color: PIN, label: 'Banking' },
  national_archives: { icon: Landmark, color: PIN, label: 'National Archives' },
  workplace: { icon: Building2, color: PIN, label: 'Workplace' },
  other: { icon: MapPin, color: PIN, label: 'Other' },
};

// Emergency category labels/colors mapped onto existing resource types
const EMERGENCY_RESOURCE_CONFIG: Record<ResourceType, { icon: any; color: string; label: string }> = {
  office: { icon: Building2, color: '#dc2626', label: 'Command Center' },
  lab: { icon: Beaker, color: '#f97316', label: 'Field Hospital' },
  venue: { icon: MapPin, color: '#eab308', label: 'Evacuation Point' },
  perk: { icon: Gift, color: '#22c55e', label: 'Resource Collection Center' },
  chamber_of_commerce: { icon: Landmark, color: '#06b6d4', label: 'Coordination Hub' },
  technology_transfer: { icon: RefreshCw, color: '#8b5cf6', label: 'Comms & Tech' },
  community: { icon: Users, color: '#ec4899', label: 'Shelter' },
  government_grant: { icon: DollarSign, color: '#3b82f6', label: 'Emergency Funding' },
  accelerator_incubator: { icon: Rocket, color: '#6366f1', label: 'Rapid Response Team' },
  university: { icon: School, color: '#dc2626', label: 'Triage Site' },
  coworking: { icon: Briefcase, color: '#14b8a6', label: 'Operations Base' },
  investor_network: { icon: TrendingUp, color: '#facc15', label: 'Aid Network' },
  human_capital: { icon: Users, color: '#0ea5e9', label: 'Volunteers' },
  event: { icon: CalendarDays, color: '#f43f5e', label: 'Crisis Briefing' },
  banking: { icon: Banknote, color: '#dc2626', label: 'Cash Distribution' },
  national_archives: { icon: Landmark, color: '#7c3aed', label: 'Records & Intel' },
  workplace: { icon: Building2, color: '#0d9488', label: 'Staging Area' },
  other: { icon: MapPin, color: '#64748b', label: 'Other' },
};

const EMERGENCY_RESOURCE_CONFIG_ES: Record<ResourceType, { icon: any; color: string; label: string }> = {
  office: { icon: Building2, color: '#dc2626', label: 'Centro de Comando' },
  lab: { icon: Beaker, color: '#f97316', label: 'Hospital de Campaña' },
  venue: { icon: MapPin, color: '#eab308', label: 'Punto de Evacuación' },
  perk: { icon: Gift, color: '#22c55e', label: 'Centro de Acopio' },
  chamber_of_commerce: { icon: Landmark, color: '#06b6d4', label: 'Centro de Coordinación' },
  technology_transfer: { icon: RefreshCw, color: '#8b5cf6', label: 'Comunicaciones y Tecnología' },
  community: { icon: Users, color: '#ec4899', label: 'Refugio' },
  government_grant: { icon: DollarSign, color: '#3b82f6', label: 'Fondos de Emergencia' },
  accelerator_incubator: { icon: Rocket, color: '#6366f1', label: 'Equipo de Respuesta Rápida' },
  university: { icon: School, color: '#dc2626', label: 'Sitio de Triaje' },
  coworking: { icon: Briefcase, color: '#14b8a6', label: 'Base de Operaciones' },
  investor_network: { icon: TrendingUp, color: '#facc15', label: 'Red de Ayuda' },
  human_capital: { icon: Users, color: '#0ea5e9', label: 'Voluntarios' },
  event: { icon: CalendarDays, color: '#f43f5e', label: 'Informe de Crisis' },
  banking: { icon: Banknote, color: '#dc2626', label: 'Distribución de Efectivo' },
  national_archives: { icon: Landmark, color: '#7c3aed', label: 'Registros e Inteligencia' },
  workplace: { icon: Building2, color: '#0d9488', label: 'Área de Preparación' },
  other: { icon: MapPin, color: '#64748b', label: 'Otro' },
};

interface GlobalResourcesMapProps {
  emergencyMode?: boolean;
  hideEarthIntelligence?: boolean;
}

export const GlobalResourcesMap = ({ emergencyMode = false, hideEarthIntelligence = false }: GlobalResourcesMapProps = {}) => {
  const { language } = useLanguage();
  const RESOURCE_CONFIG = useMemo(() => {
    if (emergencyMode) return language === 'es' ? EMERGENCY_RESOURCE_CONFIG_ES : EMERGENCY_RESOURCE_CONFIG;
    return Object.fromEntries(
      Object.entries(DEFAULT_RESOURCE_CONFIG).map(([type, config]) => [type, { ...config, label: resourceText(language, `type.${type}` as ResourceText) }]),
    ) as typeof DEFAULT_RESOURCE_CONFIG;
  }, [emergencyMode, language]);
  const { user } = useAuth();
  const { role } = useUserRole();
  const isMobile = useIsMobile();
  // Mobile light mode — computed ONCE at mount. Phones get a light map
  // (lighter style/layers, see map creation below) but keep the 3D globe;
  // desktop behavior is completely unchanged.
  const [isMobileMap] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768)
  );
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<mapboxgl.Marker[]>([]);
  const userMarker = useRef<mapboxgl.Marker | null>(null);
  const addressMarker = useRef<mapboxgl.Marker | null>(null);
  const acceleratorMarker = useRef<mapboxgl.Marker | null>(null);
  const [selectedType, setSelectedType] = useState<ResourceType | null>(null);
  const [selectedJourneyStep, setSelectedJourneyStep] = useState<JourneyStep | null>(null);
  const [search, setSearch] = useState('');
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<MapEvent | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(emergencyMode);
  const [userLocation, setUserLocation] = useState<{lat: number; lng: number} | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [acceleratorLocation, setAcceleratorLocation] = useState<{lat: number; lng: number; name: string; logo?: string} | null>(null);
  const [isRotating, setIsRotating] = useState(false);
  const isRotatingRef = useRef(false);
  const [mapStyle, setMapStyle] = useState<MapStyleType>(() => (isMobileMap ? 'default' : 'satelliteStreets'));
  const [mapReady, setMapReady] = useState(false);
  const [mapUnsupported, setMapUnsupported] = useState(false);
  // Hard cap for the full-screen loading overlay: it may only cover the map
  // while the map itself is not ready, and it must NEVER sit forever — after
  // 8s it is gone for good, whatever state the data queries are in.
  const [loadingOverlayExpired, setLoadingOverlayExpired] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLoadingOverlayExpired(true), 8000);
    return () => clearTimeout(t);
  }, []);

  const [showEarthLayers, setShowEarthLayers] = useState(false);
  const [showResourceMarkers, setShowResourceMarkers] = useState(true);
  const [hiddenTypes, setHiddenTypes] = useState<Set<ResourceType>>(new Set());
  const [terraStreamEnabled, setTerraStreamEnabled] = useState(false);
  const eventMarkers = useRef<mapboxgl.Marker[]>([]);
  const regusMarkers = useRef<mapboxgl.Marker[]>([]);
  const cameraMarkers = useRef<mapboxgl.Marker[]>([]);
  const vehicleMarkers = useRef<mapboxgl.Marker[]>([]);
  const [userEventStatus, setUserEventStatus] = useState<string | null>(null);
  const [isUpdatingRsvp, setIsUpdatingRsvp] = useState(false);
  
  // 3D Buildings, Traffic, and CCTV toggles
  const [show3DBuildings, setShow3DBuildings] = useState(!isMobileMap);
  const [showTraffic, setShowTraffic] = useState(!isMobileMap);
  const [showCCTV, setShowCCTV] = useState(false);
  const [showTransitVehicles, setShowTransitVehicles] = useState(false);
  const [showTrafficSensors, setShowTrafficSensors] = useState(false);
  
  // Workplace (Regus) state
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(null);
  const [bookingWorkspace, setBookingWorkspace] = useState<Workspace | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [regusSearch, setRegusSearch] = useState('');
  const [regusOfficeType, setRegusOfficeType] = useState<string | null>(null);
  
  // Membership status - all features unlocked
  const { loading: membershipLoading, tier: membershipTier } = useMembershipStatus();
  const hasSecurityAccess = membershipTier === 'corporate';
  const isSubscribed = true;
  const tier = 'corporate';

  // Earth Intelligence layers (admin-only)
  const {
    datasets: earthDatasets,
    hasAccess: hasEarthAccessRaw,
    toggleDataset,
    setDatasetOpacity,
    temporalMode,
    setTemporalMode,
    dayNightMode,
    setDayNightMode,
    precipMode,
    setPrecipMode,
    activeHasDayNight,
    activeHasDaily,
    activeHasMonthly,
    activeHasTimelineOption,
    precipFrames,
    currentFrameIndex,
    setCurrentFrameIndex,
    currentFrameTime,
    isPlaying,
    togglePlayback,
    stepFrame,
    selectedDate,
    setSelectedDate,
    selectedMonth,
    setSelectedMonth,
    selectedTime,
    setSelectedTime,
    hasActiveDateLayer,
    hasActiveTimeline,
    jumpToLatest,
    refreshNow,
    isRefreshing,
    noaaDataStatus,
    noaaProbedAt,
    activeNoaaDatasetName,
    firmsDays,
    setFirmsDays,
    firmsRegion,
    setFirmsRegion,
    firmsCount,
    firmsLoading,
  } = useEarthIntelligence(map.current, mapReady);

  const hasEarthAccess = hasEarthAccessRaw && !hideEarthIntelligence;



  useEffect(() => {
    if (!map.current || !mapReady) return;
    try {
      // Always keep the 3D globe projection — on mobile too (founder order
      // 2026-12-19: the Resources planet is 3D on phones again). GIBS WMS
      // layers render correctly on globe too.
      map.current.setProjection({ name: 'globe' });
    } catch {}
  }, [earthDatasets, mapReady]);


  useEffect(() => {
    if (emergencyMode) setIsLeftPanelOpen(true);
  }, [emergencyMode]);


  // AIS vessel tracking
  const ais = useAISTracking(map.current, mapReady);
  
  // Traffic cameras (real-time CCTV)
  const {
    cameras: trafficCameras,
    isLoading: camerasLoading,
    selectedCamera,
    setSelectedCamera,
  } = useTrafficCameras(map.current, mapReady, showCCTV && hasSecurityAccess);

  // Real-time transit vehicles (GTFS-RT)
  const {
    vehicles: transitVehicles,
    isLoading: vehiclesLoading,
  } = useRealtimeVehicles(map.current, mapReady, showTransitVehicles);

  // Traffic sensors (PeMS, NYC DOT, Seattle)
  const {
    sensors: trafficSensors,
    isLoading: sensorsLoading,
  } = useTrafficSensors(map.current, mapReady, showTrafficSensors);
  
  // Digital Twin 3D Buildings (Google Photorealistic 3D Tiles when API key available)
  useDigitalTwinBuildings(map.current, mapReady, show3DBuildings);

  // Routing, favorites, search history, route history
  const [showDirections, setShowDirections] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [avoidTolls, setAvoidTolls] = useState(true);

  const routing = useMapRouting({ map: map.current, mapReady, avoidTolls });
  const { favorites, addFavorite, removeFavorite } = useMapFavorites();
  const { history: searchHistory, addSearch, clearHistory: clearSearchHistory } = useMapSearchHistory();
  const { routeHistory, saveRoute } = useMapRouteHistory();
  const navMemory = useNavigationMemory();
  const offlineMaps = useOfflineMaps();

  // Bookmarks (saved to the signed-in user's account)
  const { data: bookmarkedIds = [] } = useUserBookmarks();
  const bookmarkMutation = useBookmarkResource();
  const removeBookmarkMutation = useRemoveBookmark();

  // Restore last navigation session on mount
  useEffect(() => {
    if (navMemory.lastNavigation && mapReady && !isNavigating && !routing.origin) {
      const { origin, destination, avoidTolls: cachedTolls } = navMemory.lastNavigation;
      setAvoidTolls(cachedTolls);
      routing.getDirections(origin, destination);
      setShowDirections(true);
    }
  }, [mapReady]);

  // Regus locations (only fetch when workplace selected AND subscribed)
  const regusFilters: RegusFilters = {
    search: regusSearch || undefined,
    officeType: regusOfficeType || undefined,
  };
  const { data: regusLocations, isLoading: regusLoading } = useRegusLocations(
    regusFilters, 
    selectedType === 'workplace' && isSubscribed && !emergencyMode
  );
  
  // Ref to store current resources for click handler (avoids stale closure)
  const resourcesRef = useRef<Resource[] | undefined>(undefined);

  // Address search state
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Tracking session state
  const [searchParams, setSearchParams] = useSearchParams();
  const [trackingSessionId, setTrackingSessionId] = useState<string | null>(
    searchParams.get('tracking')
  );
  const [showTrackingDialog, setShowTrackingDialog] = useState(false);

  const {
    trackedUsers,
    currentUser,
    userColor,
    isTracking,
    startTracking,
    stopTracking,
    generateSessionId,
    permissionState,
    channelStatus,
    lastUpdateAt,
    locationSource,
    requestPermission,
  } = useMapTracking(trackingSessionId);


  // Auto-open tracking dialog + auto-start broadcasting when arriving via a shared ?tracking=... link
  const trackingAutoStartedRef = useRef(false);
  useEffect(() => {
    const incoming = searchParams.get('tracking');
    if (incoming && !trackingAutoStartedRef.current && currentUser) {
      trackingAutoStartedRef.current = true;
      setShowTrackingDialog(true);
      // Give the realtime channel a moment to subscribe before broadcasting
      const t = setTimeout(() => {
        try { startTracking(); } catch (e) { console.warn('auto startTracking failed', e); }
      }, 1200);
      return () => clearTimeout(t);
    }
  }, [searchParams, currentUser, startTracking]);

  // When the current user's location first becomes available in the tracking session, fly to it
  const flewToSelfRef = useRef(false);
  useEffect(() => {
    if (flewToSelfRef.current || !currentUser || !map.current) return;
    const me = trackedUsers.find((u) => u.userId === currentUser.id);
    if (me && me.latitude && me.longitude) {
      flewToSelfRef.current = true;
      map.current.flyTo({ center: [me.longitude, me.latitude], zoom: 12, duration: 1500 });
    }
  }, [trackedUsers, currentUser]);



  // Add pulsing glow animation for flagship hubs and events
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse-glow {
        0%, 100% {
          box-shadow: 0 4px 16px rgba(16, 185, 129, 0.5), 0 0 20px rgba(16, 185, 129, 0.3), 0 2px 8px rgba(0,0,0,0.3);
        }
        50% {
          box-shadow: 0 6px 24px rgba(16, 185, 129, 0.7), 0 0 30px rgba(16, 185, 129, 0.5), 0 4px 12px rgba(0,0,0,0.4);
        }
      }
      @keyframes pulse-event {
        0%, 100% {
          box-shadow: 0 4px 12px rgba(244, 63, 94, 0.5), 0 0 20px rgba(244, 63, 94, 0.3);
          transform: scale(1);
        }
        50% {
          box-shadow: 0 6px 20px rgba(244, 63, 94, 0.7), 0 0 30px rgba(244, 63, 94, 0.5);
          transform: scale(1.05);
        }
      }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Fetch accelerator profile location if user is accelerator
  useEffect(() => {
    if (!user || role !== 'accelerator') return;
    
    const fetchAcceleratorLocation = async () => {
      const { data, error } = await supabase
        .from('accelerator_profiles')
        .select('latitude, longitude, organization_name, logo_url')
        .eq('user_id', user.id)
        .single();
      
      if (!error && data && data.latitude && data.longitude) {
        setAcceleratorLocation({
          lat: data.latitude,
          lng: data.longitude,
          name: data.organization_name,
          logo: data.logo_url || undefined
        });
      }
    };

    fetchAcceleratorLocation();
  }, [user, role]);

const { data: resources, isLoading, refetch: refetchResources } = useResources({ 
    type: selectedType === 'event' ? undefined : selectedType || undefined,
    search: search || undefined,
    journeyStep: selectedJourneyStep || undefined,
    emergency: emergencyMode,
    includeUnverified: emergencyMode,
  });

  const { data: typeCounts } = useResourceTypeCounts({
    emergency: emergencyMode,
    includeUnverified: emergencyMode,
  });

  // Keep resourcesRef in sync with latest resources data
  useEffect(() => {
    resourcesRef.current = resources;
  }, [resources]);

  // Deep-link: ?id=<resourceId> flies to and opens that resource
  const deepLinkHandledRef = useRef<string | null>(null);
  useEffect(() => {
    const targetId = searchParams.get('id');
    if (!targetId || !resources || !map.current) return;
    if (deepLinkHandledRef.current === targetId) return;

    const match = resources.find(r => r.id === targetId);
    if (!match) return;

    deepLinkHandledRef.current = targetId;

    const flyWhenReady = () => {
      if (!map.current) return;
      if (match.latitude && match.longitude) {
        map.current.flyTo({
          center: [match.longitude, match.latitude],
          zoom: 15,
          duration: 1800,
          essential: true,
        });
      }
      setSelectedResource(match);
      setIsLeftPanelOpen(true);
    };

    if (map.current.loaded()) {
      flyWhenReady();
    } else {
      map.current.once('load', flyWhenReady);
    }
  }, [resources, searchParams]);

  // A resource asked for before the list arrived opens once it does.
  const askedResourceRef = useRef<string | null>(null);
  useEffect(() => {
    const match = askedResourceRef.current && resources?.find(r => r.id === askedResourceRef.current);
    if (!match) return;
    askedResourceRef.current = null;
    setSelectedResource(match);
  }, [resources]);

  // Listen for Genius AI resource navigation events
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { search?: string; resourceId?: string; resourceType?: string };
      
      // Apply resource type filter when Genius requests one
      if (detail.resourceType) {
        setSelectedType(detail.resourceType as ResourceType);
      }

      // Set search query
      if (detail.search) {
        setSearch(detail.search);

      }
      
      // Open left panel so user sees search results
      setIsLeftPanelOpen(true);
      
      // If a specific resource ID was provided, find and select it
      if (detail.resourceId) {
        const match = resources?.find(r => r.id === detail.resourceId);
        if (!match) askedResourceRef.current = detail.resourceId;
        if (match) {
          setSelectedResource(match);
          // Fly to the resource on the map
          if (map.current && match.latitude && match.longitude) {
            map.current.flyTo({
              center: [match.longitude, match.latitude],
              zoom: 14,
              duration: 2000,
            });
          }
        }
      }
    };

    window.addEventListener('genius-resource-navigate', handler);
    return () => window.removeEventListener('genius-resource-navigate', handler);
  }, [resources]);

  // Listen for Genius AI map coordinate navigation (cameras, streets, buildings)
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail || !map.current) return;

      const { lat, lng, zoom, layer } = detail;

      // Enable the requested layer
      if (layer === 'cctv') {
        setShowCCTV(true);
      } else if (layer === 'sensors') {
        setShowTrafficSensors(true);
      } else if (layer === 'transit') {
        setShowTransitVehicles(true);
      }

      // Fly to the coordinates
      if (lat && lng) {
        hasAutoCentered.current = true;
        map.current.flyTo({
          center: [lng, lat],
          zoom: zoom || 14,
          duration: 2500,
          essential: true,
        });
      }
    };

    window.addEventListener('genius-map-navigate', handler);
    return () => window.removeEventListener('genius-map-navigate', handler);
  }, []);

  // Listen for Genius AI directions navigation
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;
      const { fromName, fromLat, fromLng, toName, toLat, toLng } = detail;
      setShowDirections(true);
      hasAutoCentered.current = true;
      if (fromLat === 0 && fromLng === 0) {
        navigator.geolocation?.getCurrentPosition(
          (pos) => {
            routing.getDirections(
              { lat: pos.coords.latitude, lng: pos.coords.longitude, name: mt('My Location') },
              { lat: toLat, lng: toLng, name: toName }
            );
          },
          () => { routing.setDestination({ lat: toLat, lng: toLng, name: toName }); }
        );
      } else {
        routing.getDirections(
          { lat: fromLat, lng: fromLng, name: fromName },
          { lat: toLat, lng: toLng, name: toName }
        );
      }
    };
    window.addEventListener('genius-directions-navigate', handler);
    return () => window.removeEventListener('genius-directions-navigate', handler);
  }, [routing]);

  // Fetch events for map
  const { data: mapEvents, isLoading: isLoadingEvents, refetch: refetchEvents } = useEventsForMap(!emergencyMode);

  // Geocode address using Mapbox
  const geocodeAddress = useCallback(async (query: string) => {
    if (!query || query.length < 3) {
      setAddressSuggestions([]);
      return;
    }

    try {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${mapboxgl.accessToken}&types=address,place,poi&limit=5`
      );
      const data = await response.json();
      
      if (data.features) {
        setAddressSuggestions(data.features);
        setShowSuggestions(true);
      }
    } catch (error) {
      console.error('Geocoding error:', error);
    }
  }, []);

  // Handle address selection from suggestions
  const handleAddressSelect = useCallback((feature: any) => {
    const [lng, lat] = feature.center;
    
    // Remove existing address marker
    if (addressMarker.current) {
      addressMarker.current.remove();
    }

    // Create a temporary address marker
    const el = document.createElement('div');
    el.innerHTML = `
      <div style="position: relative;">
        <div style="
          width: 40px;
          height: 40px;
          background: #10b981;
          border: 3px solid white;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.5);
        ">
          <div style="
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(45deg);
            color: white;
            font-size: 16px;
          ">📍</div>
        </div>
      </div>
    `;

    addressMarker.current = new mapboxgl.Marker({
      element: el,
      anchor: 'bottom',
    })
      .setLngLat([lng, lat])
      .setPopup(new mapboxgl.Popup().setHTML(`
        <div style="padding: 8px;">
          <strong>${feature.text}</strong>
          <p style="color: #666; font-size: 12px; margin-top: 4px;">${feature.place_name}</p>
        </div>
      `))
      .addTo(map.current!);

    // Open the popup
    addressMarker.current.togglePopup();

    // Fly to the address
    map.current?.flyTo({
      center: [lng, lat],
      zoom: 15,
      duration: 2000,
    });

    setSearch(feature.place_name);
    setShowSuggestions(false);
    setAddressSuggestions([]);

    toast({
      title: mt("Address found"),
      description: feature.place_name,
    });
  }, []);

  // Debounced search for addresses
  useEffect(() => {
    const timer = setTimeout(() => {
      // Check if it looks like an address (has numbers or common address keywords)
      const isAddressLike = /\d/.test(search) || 
        /\b(st|street|ave|avenue|blvd|road|rd|drive|dr|way|lane|ln|court|ct|place|pl)\b/i.test(search);
      
      if (isAddressLike && search.length >= 5) {
        geocodeAddress(search);
      } else {
        setAddressSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search, geocodeAddress]);

  // Tracking session handlers
  const handleCreateSession = useCallback(() => {
    const newSessionId = generateSessionId();
    setTrackingSessionId(newSessionId);
    setSearchParams({ tracking: newSessionId });
    toast({
      title: mt("Tracking session created"),
      description: mt("Share the link with others to track locations together"),
    });
  }, [generateSessionId, setSearchParams]);

  const handleJoinSession = useCallback((sessionId: string) => {
    setTrackingSessionId(sessionId);
    setSearchParams({ tracking: sessionId });
    toast({
      title: mt("Joined tracking session"),
      description: mt("You've joined the location tracking session"),
    });
  }, [setSearchParams]);

  const handleLeaveSession = useCallback(() => {
    stopTracking();
    setTrackingSessionId(null);
    setSearchParams({});
    toast({
      title: mt("Left tracking session"),
      description: mt("You've left the location tracking session"),
    });
  }, [stopTracking, setSearchParams]);

  const requestUserLocation = () => {
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
        setUserLocation(coords);
        map.current?.flyTo({ center: [coords.lng, coords.lat], zoom: 10, duration: 2000 });
        setIsLocating(false);
        toast({ title: mt("Location found"), description: mt("Showing your current location") });
      },
      (error) => {
        toast({ title: mt("Location unavailable"), description: mt("Unable to get your location"), variant: "destructive" });
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  // Fetch user's RSVP status when event is selected
  useEffect(() => {
    const fetchUserEventStatus = async () => {
      if (!user || !selectedEvent) {
        setUserEventStatus(null);
        return;
      }

      const { data } = await supabase
        .from('event_attendees')
        .select('status')
        .eq('event_id', selectedEvent.id)
        .eq('user_id', user.id)
        .maybeSingle();

      setUserEventStatus(data?.status || null);
    };

    fetchUserEventStatus();
  }, [user, selectedEvent?.id]);

  // Handle RSVP attendance
  const handleEventAttendance = async (status: 'going' | 'maybe' | 'declined') => {
    if (!user || !selectedEvent) return;

    setIsUpdatingRsvp(true);
    try {
      const { error } = await supabase
        .from('event_attendees')
        .upsert({
          event_id: selectedEvent.id,
          user_id: user.id,
          status
        }, { onConflict: 'event_id,user_id' });

      if (error) throw error;

      setUserEventStatus(status);
      refetchEvents();
      toast({
        title: status === 'going' ? mt("You're going!") : status === 'maybe' ? mt("Marked as maybe") : mt("RSVP declined"),
        description: status === 'going' ? `You'll attend ${selectedEvent.title}` : undefined,
      });
    } catch (error) {
      console.error('RSVP error:', error);
      toast({
        title: mt("Failed to update RSVP"),
        description: mt("Please try again"),
        variant: "destructive",
      });
    } finally {
      setIsUpdatingRsvp(false);
    }
  };

  // Real-time subscription for event attendees
  useEffect(() => {
    const channel = supabase
      .channel('map-event-attendees')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'event_attendees' },
        () => refetchEvents()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetchEvents]);

  // Real-time subscription for resource changes (admin edits sync)
  useEffect(() => {
    const channel = supabase
      .channel('globe-resources-sync')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'resources' },
        (payload) => {
          // Refetch main resources query when admin makes changes
          refetchResources();
          
          // Immediately update selectedResource if it was the one edited
          if (selectedResource && payload.new && (payload.new as any).id === selectedResource.id) {
            setSelectedResource(payload.new as Resource);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetchResources, selectedResource?.id]);

  // Update selectedResource when resources refetch (for real-time card updates)
  const selectedResourceIdRef = useRef<string | null>(null);
  selectedResourceIdRef.current = selectedResource?.id ?? null;
  useEffect(() => {
    const selId = selectedResourceIdRef.current;
    if (!selId || !resources) return;
    const updated = resources.find(r => r.id === selId);
    if (updated && (
      updated.logo_url !== selectedResource?.logo_url || 
      updated.description !== selectedResource?.description || 
      updated.title !== selectedResource?.title
    )) {
      setSelectedResource(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resources]);

  // Store for dynamically added image keys
  const addedImageKeys = useRef<Set<string>>(new Set());
  // Track icons currently being generated/loaded to prevent duplicate work
  const loadingImageKeys = useRef<Set<string>>(new Set());
  // Auto-center once on the geographic middle of all resources
  const hasAutoCentered = useRef(false);
  // Persisted camera (center/zoom/pitch/bearing) restored on mount
  const restoredViewRef = useRef(false);
  const detachViewPersistence = useRef<(() => void) | null>(null);


  useEffect(() => {
    if (hasAutoCentered.current) return;
    if (!map.current || !mapReady) return;
    // Respect a restored viewport — the user's last camera wins
    if (restoredViewRef.current) {
      hasAutoCentered.current = true;
      return;
    }
    // Respect deep links (?id=...) — don't override a targeted fly-to
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('id')) {
      hasAutoCentered.current = true;
      return;
    }
    const points = (resources || []).filter(r => r.latitude && r.longitude && r.location_type !== 'online');
    if (points.length === 0) return;
    hasAutoCentered.current = true;
    const bounds = new mapboxgl.LngLatBounds();
    points.forEach(r => bounds.extend([r.longitude as number, r.latitude as number]));
    map.current.fitBounds(bounds, { padding: 80, maxZoom: 6, duration: 1500 });
  }, [resources, mapReady]);


  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    // WebGL guard (2026-12-27): Mapbox GL needs WebGL2. A browser with
    // graphics acceleration off (the founder's Opera) throws "Failed to
    // initialize WebGL" out of the Map constructor, which used to take
    // the whole session down to the recovery console. Detect it here
    // and degrade to a plain notice inside the map area instead — the
    // panels and the resource list keep working.
    try {
      const probe = document.createElement('canvas');
      if (!probe.getContext('webgl2')) {
        setMapUnsupported(true);
        return;
      }
    } catch {
      setMapUnsupported(true);
      return;
    }

    const savedView = loadMapView('resources');
    restoredViewRef.current = !!savedView;

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: isMobileMap ? MAP_STYLES.default.url : MAP_STYLES.satelliteStreets.url,
        projection: { name: 'globe' },
        zoom: savedView?.zoom ?? 2.5,
        center: savedView ? [savedView.lng, savedView.lat] : [-122.4, 37.8],
        // On mobile a saved desktop view must not restore its pitch — flat only.
        pitch: isMobileMap ? 0 : (savedView?.pitch ?? 45),
        bearing: savedView?.bearing ?? 0,
        antialias: !isMobileMap,
      });
    } catch {
      map.current = null;
      setMapUnsupported(true);
      return;
    }

    detachViewPersistence.current = attachMapViewPersistence(map.current as any, 'resources');



    map.current.on('style.load', () => {
      if (!map.current) return;

      map.current.setFog({
        color: '#0f172a',
        'high-color': '#1e293b',
        'horizon-blend': 0.02,
        'space-color': '#020617',
        'star-intensity': 0.15
      });
      
      // ── 3D Buildings Layer ──
      // Uses Mapbox composite source 'building' layer with fill-extrusion
      if (!isMobileMap && !map.current.getLayer('3d-buildings')) {
        map.current.addLayer({
          id: '3d-buildings',
          source: 'composite',
          'source-layer': 'building',
          filter: ['==', 'extrude', 'true'],
          type: 'fill-extrusion',
          minzoom: 13,
          paint: {
            'fill-extrusion-color': [
              'interpolate',
              ['linear'],
              ['get', 'height'],
              0, '#334155',
              20, '#475569',
              50, '#64748b',
              100, '#94a3b8',
              200, '#cbd5e1'
            ],
            'fill-extrusion-height': ['get', 'height'],
            'fill-extrusion-base': ['get', 'min_height'],
            'fill-extrusion-opacity': 0.8,
          },
        });
      }
      
      // ── Real-Time Traffic Layer ──
      // Uses Mapbox Traffic v1 vector tiles
      if (!isMobileMap && !map.current.getSource('mapbox-traffic')) {
        map.current.addSource('mapbox-traffic', {
          type: 'vector',
          url: 'mapbox://mapbox.mapbox-traffic-v1',
        });
        
        map.current.addLayer({
          id: 'traffic-flow',
          type: 'line',
          source: 'mapbox-traffic',
          'source-layer': 'traffic',
          minzoom: 6,
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': [
              'match',
              ['get', 'congestion'],
              'low', '#22c55e',
              'moderate', '#eab308',
              'heavy', '#f97316',
              'severe', '#ef4444',
              '#64748b'
            ],
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6, 1,
              12, 3,
              18, 6
            ],
            'line-opacity': 0.75,
          },
        });
      }
      
      // Add GeoJSON source for resource markers
      map.current.addSource('resources', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: []
        }
      });

      // Add symbol layer for native markers
      map.current.addLayer({
        id: 'resource-markers',
        type: 'symbol',
        source: 'resources',
        layout: {
          'icon-image': ['get', 'iconKey'],
          'icon-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            0, 0.5,
            5, 0.7,
            10, 0.9,
            15, 1.0
          ],
          'icon-anchor': 'center',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true
        }
      });

      // Click handler for native markers
      map.current.on('click', 'resource-markers', (e) => {
        if (!e.features || e.features.length === 0) return;
        const feature = e.features[0];
        const resourceId = feature.properties?.id;
        // Use resourcesRef to access current resources (avoids stale closure)
        const resource = resourcesRef.current?.find(r => r.id === resourceId);
        if (resource) {
          setSelectedResource(resource);
          if (resource.latitude && resource.longitude) {
            map.current?.flyTo({
              center: [resource.longitude, resource.latitude],
              zoom: 12,
              duration: 2000,
            });
          }
        }
      });

      // Cursor pointer on hover
      map.current.on('mouseenter', 'resource-markers', () => {
        if (map.current) map.current.getCanvas().style.cursor = 'pointer';
      });
      map.current.on('mouseleave', 'resource-markers', () => {
        if (map.current) map.current.getCanvas().style.cursor = '';
      });
      
      // Ensure the map is visible
      map.current.resize();
      setMapReady(true);
    });

    // Auto-rotate globe
    let userInteracting = false;
    const spinGlobe = () => {
      if (!map.current || userInteracting || !isRotatingRef.current || isMobileMap) return;
      const center = map.current.getCenter();
      center.lng -= 0.15;
      map.current.easeTo({ center, duration: 1000, easing: (n) => n });
    };

    map.current.on('mousedown', () => { userInteracting = true; });
    map.current.on('mouseup', () => { 
      userInteracting = false; 
      setTimeout(spinGlobe, 100);
    });
    map.current.on('moveend', spinGlobe);
    
    // Initial spin
    setTimeout(spinGlobe, 500);

    return () => {
      detachViewPersistence.current?.();
      detachViewPersistence.current = null;
      map.current?.remove();
      map.current = null;
    };

  }, []);

  // Sync isRotating state with ref for spinGlobe closure
  useEffect(() => {
    isRotatingRef.current = isRotating;
  }, [isRotating]);

  // Handle map style change
  const handleStyleChange = useCallback((style: MapStyleType) => {
    if (!map.current) return;
    setMapStyle(style);
    setMapReady(false);
    map.current.setStyle(MAP_STYLES[style].url);
    
    // Re-apply fog and sources after style loads
    map.current.once('style.load', () => {
      if (!map.current) return;

      map.current.setFog({
        color: '#0f172a',
        'high-color': '#1e293b',
        'horizon-blend': 0.02,
        'space-color': '#020617',
        'star-intensity': 0.15
      });
      
      // Re-add GeoJSON source for resource markers
      if (!map.current.getSource('resources')) {
        map.current.addSource('resources', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: []
          }
        });
        
        map.current.addLayer({
          id: 'resource-markers',
          type: 'symbol',
          source: 'resources',
          layout: {
            'icon-image': ['get', 'iconKey'],
            'icon-size': [
              'interpolate',
              ['linear'],
              ['zoom'],
              0, 0.5,
              5, 0.7,
              10, 0.9,
              15, 1.0
            ],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });
      }
      
      // Re-add 3D buildings layer
      if (!isMobileMap && !map.current.getLayer('3d-buildings')) {
        map.current.addLayer({
          id: '3d-buildings',
          source: 'composite',
          'source-layer': 'building',
          filter: ['==', 'extrude', 'true'],
          type: 'fill-extrusion',
          minzoom: 13,
          paint: {
            'fill-extrusion-color': [
              'interpolate',
              ['linear'],
              ['get', 'height'],
              0, '#334155',
              20, '#475569',
              50, '#64748b',
              100, '#94a3b8',
              200, '#cbd5e1'
            ],
            'fill-extrusion-height': ['get', 'height'],
            'fill-extrusion-base': ['get', 'min_height'],
            'fill-extrusion-opacity': 0.8,
          },
        });
      }
      
      // Re-add traffic layer
      if (!isMobileMap && !map.current.getSource('mapbox-traffic')) {
        map.current.addSource('mapbox-traffic', {
          type: 'vector',
          url: 'mapbox://mapbox.mapbox-traffic-v1',
        });
        
        map.current.addLayer({
          id: 'traffic-flow',
          type: 'line',
          source: 'mapbox-traffic',
          'source-layer': 'traffic',
          minzoom: 6,
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': [
              'match',
              ['get', 'congestion'],
              'low', '#22c55e',
              'moderate', '#eab308',
              'heavy', '#f97316',
              'severe', '#ef4444',
              '#64748b'
            ],
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6, 1,
              12, 3,
              18, 6
            ],
            'line-opacity': 0.75,
          },
        });
      }
      
      // Clear added image keys so they get re-added
      addedImageKeys.current.clear();
      loadingImageKeys.current.clear();
      setMapReady(true);
    });
    
    toast({
      title: mt("Map Style Changed"),
      description: mt(MAP_STYLES[style].label),
    });
  }, []);

  // User location marker
  useEffect(() => {
    if (!map.current || !userLocation) return;
    
    // Remove existing user marker
    if (userMarker.current) {
      userMarker.current.remove();
    }
    
    // Create pulsing blue dot marker for user
    const el = document.createElement('div');
    el.innerHTML = `
      <style>
        @keyframes pulse-location {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.3; transform: scale(1.5); }
        }
      </style>
      <div style="position: relative;">
        <div style="width: 16px; height: 16px; background: white; border: 4px solid #10b981; border-radius: 50%; box-shadow: 0 0 10px rgba(16,185,129,0.5);"></div>
        <div style="position: absolute; top: -4px; left: -4px; width: 24px; height: 24px; background: rgba(16,185,129,0.3); border-radius: 50%; animation: pulse-location 2s infinite;"></div>
      </div>
    `;
    
    userMarker.current = new mapboxgl.Marker(el)
      .setLngLat([userLocation.lng, userLocation.lat])
      .addTo(map.current);
    
    return () => {
      userMarker.current?.remove();
    };
  }, [userLocation]);

  useEffect(() => {
    if (!map.current || !resources || !mapReady) return;

    // Clear old HTML markers (no longer used, but clean up any legacy ones)
    markers.current.forEach(marker => marker.remove());
    markers.current = [];

    // Wait until the 'resources' source actually exists — it is added by the
    // style.load handler, so its presence proves the style is ready for
    // setData/addImage. Do NOT gate on isStyleLoaded(): with the globe +
    // satellite + fog scene some source is effectively always loading, so
    // isStyleLoaded() can stay false far beyond any retry window — and the
    // old ~20s give-up then left the map with zero markers for the whole
    // session. Keep retrying (slower after ~20s) until the source appears
    // or the effect is cleaned up; never give up permanently.
    let cancelled = false;
    let attempts = 0;
    const tryRender = () => {
      if (cancelled || !map.current) return;
      const ready = !!map.current.getSource('resources');
      if (ready) {
        updateResourceMarkers();
        return;
      }
      attempts++;
      setTimeout(tryRender, attempts > 100 ? 1000 : 200);
    };
    tryRender();

    async function updateResourceMarkers() {
      if (!map.current || cancelled) return;

      const physicalResources = resources!.filter(r => r.latitude && r.longitude && r.location_type !== 'online' && !hiddenTypes.has(r.resource_type));

      const source = map.current!.getSource('resources') as mapboxgl.GeoJSONSource;
      if (!source) return;


      // Local helpers
      const getTypeIconKey = (resourceType: ResourceType) => `type-${resourceType}`;
      const getLogoIconKey = (id: string) => `res-${id}`;

      const buildFeatures = (): GeoJSON.Feature[] =>
        physicalResources.map((resource) => {
          const typeKey = getTypeIconKey(resource.resource_type);
          const logoKey = getLogoIconKey(resource.id);

          // IMPORTANT: default to type icons so markers show immediately.
          // Switch to logo icon only after the image exists in the style.
          const iconKey = resource.logo_url && (addedImageKeys.current.has(logoKey) || map.current?.hasImage(logoKey))
            ? logoKey
            : typeKey;

          return {
            type: 'Feature' as const,
            geometry: {
              type: 'Point' as const,
              coordinates: [resource.longitude!, resource.latitude!],
            },
            properties: {
              id: resource.id,
              iconKey,
              resourceType: resource.resource_type,
            },
          };
        });

      const applySourceData = () => {
        if (!map.current) return;
        source.setData({
          type: 'FeatureCollection',
          features: buildFeatures(),
        });

        // Ensure layer visibility matches current toggle state
        if (map.current.getLayer('resource-markers')) {
          map.current.setLayoutProperty('resource-markers', 'visibility', showResourceMarkers ? 'visible' : 'none');
        }
      };

      // Load marker icon helpers once
      const { createCircleMarkerIcon, createTypeIcon } = await import('@/lib/mapMarkerIcons');
      // The map may have been closed, or the list replaced, while that loaded.
      if (cancelled || !map.current) return;

      // Ensure type icons exist for ALL types present (needed as placeholders)
      const seenTypeKeys = new Set<string>();
      for (const resource of physicalResources) {
        const config = RESOURCE_CONFIG[resource.resource_type];
        const typeKey = getTypeIconKey(resource.resource_type);

        if (
          !seenTypeKeys.has(typeKey) &&
          !addedImageKeys.current.has(typeKey) &&
          !map.current.hasImage(typeKey)
        ) {
          seenTypeKeys.add(typeKey);
          const imageData = createTypeIcon(config.color, resource.resource_type, 48);
          map.current.addImage(typeKey, imageData);
          addedImageKeys.current.add(typeKey);
        }
      }

      // Show markers immediately using type icons
      applySourceData();

      // Collect logo icons to load (in background)
      const logoIconsToLoad: {
        key: string;
        resource: Resource;
        config: typeof RESOURCE_CONFIG[ResourceType];
        isOfficialPartner: boolean;
        isFlagshipHub: boolean;
      }[] = [];

      for (const resource of physicalResources) {
        if (!resource.logo_url) continue;

        const key = getLogoIconKey(resource.id);
        const config = RESOURCE_CONFIG[resource.resource_type];
        const isOfficialPartner = resource.is_official_partner === true;
        const isFlagshipHub = resource.title?.includes('Startup Factory Hub') && isOfficialPartner;

        if (
          !addedImageKeys.current.has(key) &&
          !loadingImageKeys.current.has(key) &&
          !map.current.hasImage(key)
        ) {
          logoIconsToLoad.push({ key, resource, config, isOfficialPartner, isFlagshipHub });
        }
      }

      if (logoIconsToLoad.length === 0) return;

      // Debounced refresh to swap type icons -> logos as they become available
      let refreshTimer: number | null = null;
      const scheduleRefresh = () => {
        if (refreshTimer) return;
        refreshTimer = window.setTimeout(() => {
          refreshTimer = null;
          applySourceData();
        }, 250);
      };

      const CONCURRENCY = 6;
      let index = 0;

      const loadNext = async () => {
        while (!cancelled && map.current && index < logoIconsToLoad.length) {
          const item = logoIconsToLoad[index++];
          const { key, resource, config, isOfficialPartner, isFlagshipHub } = item;

          // Mark as loading immediately so we don't start it again if updateResourceMarkers reruns
          loadingImageKeys.current.add(key);

          const size = isFlagshipHub ? 64 : 48;

          try {
            let imageData: ImageData;

            try {
              imageData = await createCircleMarkerIcon({
                size,
                borderColor: config.color,
                backgroundColor: config.color,
                logoUrl: resource.logo_url!,
                resourceType: resource.resource_type,
                isOfficialPartner,
                isFlagshipHub,
              });
            } catch {
              // If logo fails, still add a stable fallback under the same key
              imageData = createTypeIcon(config.color, resource.resource_type, size);
            }

            if (map.current && !map.current.hasImage(key)) {
              map.current.addImage(key, imageData);
            }

            // Mark as available regardless of addImage outcome (prevents infinite retries)
            addedImageKeys.current.add(key);
            scheduleRefresh();
          } finally {
            loadingImageKeys.current.delete(key);
          }
        }
      };

      // Run workers in parallel (capped)
      Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, logoIconsToLoad.length) }, () => loadNext())
      ).finally(() => {
        scheduleRefresh();
      });
    }

    return () => { cancelled = true; };
  }, [resources, mapReady, showResourceMarkers, hiddenTypes]);


  // Add Regus workspace markers to map
  useEffect(() => {
    if (!map.current) return;
    
    // Clear existing Regus markers
    regusMarkers.current.forEach(marker => marker.remove());
    regusMarkers.current = [];
    
    // Only show when workplace is selected and subscribed
    if (emergencyMode) return;
    if (selectedType !== 'workplace' || !isSubscribed || !regusLocations) return;
    
    regusLocations.forEach(ws => {
      const markerSize = 36;
      const el = document.createElement('div');
      el.className = 'regus-marker';
      el.style.cssText = `
        width: ${markerSize}px;
        height: ${markerSize}px;
        min-width: ${markerSize}px;
        min-height: ${markerSize}px;
        max-width: ${markerSize}px;
        max-height: ${markerSize}px;
        cursor: pointer;
      `;
      
      const markerEl = document.createElement('div');
      markerEl.style.cssText = `
        width: ${markerSize}px;
        height: ${markerSize}px;
        min-width: ${markerSize}px;
        min-height: ${markerSize}px;
        max-width: ${markerSize}px;
        max-height: ${markerSize}px;
        background: ${ws.image_url ? `url(${ws.image_url}) center/cover,` : ''} linear-gradient(135deg, #059669, #10b981);
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 4px 12px rgba(5, 150, 105, 0.5);
      `;
      el.appendChild(markerEl);
      
      el.addEventListener('click', () => {
        setSelectedWorkspace(ws);
        setSelectedResource(null);
        setSelectedEvent(null);
        if (map.current) {
          map.current.flyTo({ center: [ws.longitude, ws.latitude], zoom: 14, duration: 2000 });
        }
      });
      
      const marker = new mapboxgl.Marker({ element: el, anchor: 'center', offset: [0, 0] })
        .setLngLat([ws.longitude, ws.latitude])
        .addTo(map.current!);
      
      regusMarkers.current.push(marker);
    });
    
    return () => {
      regusMarkers.current.forEach(marker => marker.remove());
      regusMarkers.current = [];
    };
  }, [regusLocations, selectedType, isSubscribed, emergencyMode]);

  // Toggle 3D buildings layer visibility
  useEffect(() => {
    if (!map.current || !mapReady) return;
    if (map.current.getLayer('3d-buildings')) {
      map.current.setLayoutProperty('3d-buildings', 'visibility', show3DBuildings ? 'visible' : 'none');
    }
  }, [show3DBuildings, mapReady]);

  // Toggle traffic layer visibility
  useEffect(() => {
    if (!map.current || !mapReady) return;
    if (map.current.getLayer('traffic-flow')) {
      map.current.setLayoutProperty('traffic-flow', 'visibility', showTraffic ? 'visible' : 'none');
    }
  }, [showTraffic, mapReady]);

  // Camera markers using native Mapbox GeoJSON layer - mathematically pinned to coordinates
  // These are rendered by WebGL, not DOM, so they CANNOT drift during zoom/pan
  const cameraLayerAdded = useRef(false);
  
  useEffect(() => {
    if (!map.current || !mapReady) return;
    
    const sourceId = 'cctv-cameras-source';
    const layerId = 'cctv-cameras-layer';
    
    if (!showCCTV || !trafficCameras || trafficCameras.length === 0) {
      // Hide layer if exists
      if (map.current.getLayer(layerId)) {
        map.current.setLayoutProperty(layerId, 'visibility', 'none');
      }
      return;
    }
    
    // Build GeoJSON from camera data
    const geojson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: trafficCameras.map((cam) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [cam.lng, cam.lat],
        },
        properties: {
          id: cam.id,
          name: cam.name,
          imageUrl: cam.imageUrl,
          source: cam.source,
          lat: cam.lat,
          lng: cam.lng,
          streamUrl: cam.streamUrl || '',
          refreshRate: cam.refreshRate || 10,
          isStream: (cam.streamUrl && cam.feedVerified) ? 1 : 0,
        },
      })),
    };
    
    if (map.current.getSource(sourceId)) {
      // Update existing source
      (map.current.getSource(sourceId) as mapboxgl.GeoJSONSource).setData(geojson);
      if (map.current.getLayer(layerId)) {
        map.current.setLayoutProperty(layerId, 'visibility', 'visible');
      }
    } else {
      // Create source and layer
      map.current.addSource(sourceId, {
        type: 'geojson',
        data: geojson,
      });
      
      map.current.addLayer({
        id: layerId,
        type: 'circle',
        source: sourceId,
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            3, 2,
            7, 4,
            10, 6,
            14, 10,
          ],
          'circle-color': [
            'case',
            ['==', ['get', 'isStream'], 1],
            '#22c55e', // green for live streaming cameras
            '#dc2626', // red for snapshot cameras
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': 1,
        },
      });
      
      cameraLayerAdded.current = true;
      
      // Click handler
      map.current.on('click', layerId, (e) => {
        if (!e.features || e.features.length === 0) return;
        const props = e.features[0].properties;
        if (!props) return;
        
        const cam: TrafficCamera = {
          id: props.id,
          name: props.name,
          lat: props.lat,
          lng: props.lng,
          imageUrl: props.imageUrl,
          source: props.source,
          streamUrl: props.streamUrl || undefined,
          refreshRate: props.refreshRate || 10,
        };
        setSelectedCamera(cam);
      });
      
      // Cursor style on hover
      map.current.on('mouseenter', layerId, () => {
        if (map.current) map.current.getCanvas().style.cursor = 'pointer';
      });
      map.current.on('mouseleave', layerId, () => {
        if (map.current) map.current.getCanvas().style.cursor = '';
      });
    }
    
  }, [trafficCameras, showCCTV, mapReady]);

  // Camera projection on map (pulsing circle when camera selected)
  useEffect(() => {
    if (!map.current || !mapReady) return;
    
    const sourceId = 'camera-projection';
    const layerId = 'camera-projection-pulse';
    
    if (selectedCamera) {
      const geojson: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [selectedCamera.lng, selectedCamera.lat] },
          properties: {}
        }]
      };
      
      if (map.current.getSource(sourceId)) {
        (map.current.getSource(sourceId) as mapboxgl.GeoJSONSource).setData(geojson);
      } else {
        map.current.addSource(sourceId, { type: 'geojson', data: geojson });
        map.current.addLayer({
          id: layerId,
          type: 'circle',
          source: sourceId,
          paint: {
            'circle-radius': 30,
            'circle-color': '#dc2626',
            'circle-opacity': 0.2,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#dc2626',
            'circle-stroke-opacity': 0.6,
          },
        });
      }
    } else {
      if (map.current.getLayer(layerId)) map.current.removeLayer(layerId);
      if (map.current.getSource(sourceId)) map.current.removeSource(sourceId);
    }
  }, [selectedCamera, mapReady]);

  // Add transit vehicle markers
  useEffect(() => {
    if (!map.current || !mapReady) return;
    
    vehicleMarkers.current.forEach(m => m.remove());
    vehicleMarkers.current = [];
    
    if (!showTransitVehicles || !transitVehicles || transitVehicles.length === 0) return;
    
    transitVehicles.forEach((v) => {
      const el = document.createElement('div');
      const isTrain = v.vehicleType === 'train';
      const isTram = v.vehicleType === 'tram';
      const color = isTrain ? '#f97316' : isTram ? '#a7f3d0' : '#10b981';
      
      el.style.cssText = `
        width: 20px;
        height: 20px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        background: ${color};
        border: 1.5px solid white;
        border-radius: ${isTrain ? '4px' : '50%'};
        box-shadow: 0 1px 4px rgba(0,0,0,0.4);
      `;
      
      // Direction arrow — rotation applied to inner SVG to keep marker centered
      const heading = v.heading || 0;
      el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="white" stroke="none" style="transform:rotate(${heading}deg);transition:transform 0.5s ease;"><polygon points="12,2 22,22 12,17 2,22"/></svg>`;
      
      el.title = `${v.agency} - ${v.route} (${v.vehicleType})`;
      
      const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([v.lng, v.lat])
        .addTo(map.current!);
      
      vehicleMarkers.current.push(marker);
    });
    
    return () => {
      vehicleMarkers.current.forEach(m => m.remove());
      vehicleMarkers.current = [];
    };
  }, [transitVehicles, showTransitVehicles, mapReady]);

  // Add traffic sensor markers as colored dots on roads
  const sensorMarkers = useRef<mapboxgl.Marker[]>([]);
  useEffect(() => {
    if (!map.current || !mapReady) return;
    
    sensorMarkers.current.forEach(m => m.remove());
    sensorMarkers.current = [];
    
    if (!showTrafficSensors || !trafficSensors || trafficSensors.length === 0) return;
    
    const congestionColors: Record<string, string> = {
      free: '#22c55e',
      light: '#84cc16',
      moderate: '#eab308',
      heavy: '#f97316',
      severe: '#ef4444',
    };
    
    trafficSensors.forEach((sensor) => {
      const el = document.createElement('div');
      const color = congestionColors[sensor.congestion] || '#64748b';
      
      el.style.cssText = `
        width: 14px;
        height: 14px;
        background: ${color};
        border: 1.5px solid white;
        border-radius: 50%;
        box-shadow: 0 0 6px ${color}80;
        cursor: pointer;
        transform-origin: center center;
        will-change: transform;
      `;
      el.title = `${sensor.roadName} - ${sensor.speed}mph, ${sensor.congestion}`;
      
      const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([sensor.lng, sensor.lat])
        .addTo(map.current!);
      
      sensorMarkers.current.push(marker);
    });
    
    return () => {
      sensorMarkers.current.forEach(m => m.remove());
      sensorMarkers.current = [];
    };
  }, [trafficSensors, showTrafficSensors, mapReady]);

  // Recording sessions for cameras
  const [playbackSession, setPlaybackSession] = useState<RecordingSession | null>(null);
  

  // Add event markers to map
  useEffect(() => {
    // Show events when "All Resources" (null) or "Events" is selected
    if (!map.current || (selectedType !== null && selectedType !== 'event')) {
      // Clear event markers if not showing events
      eventMarkers.current.forEach(marker => marker.remove());
      eventMarkers.current = [];
      return;
    }

    // Clear existing event markers
    eventMarkers.current.forEach(marker => marker.remove());
    eventMarkers.current = [];

    if (emergencyMode) return;
    if (!mapEvents) return;

    // Add event markers
    mapEvents.forEach(event => {
      const now = new Date();
      const startDate = new Date(event.start_date);
      const endDate = new Date(event.end_date);
      const isLive = now >= startDate && now <= endDate;
      const isUpcoming = now < startDate;
      
      const markerSize = 36;
      const eventColor = '#f43f5e'; // Rose color for events
      
      const el = document.createElement('div');
      el.className = 'event-marker';
      el.style.cssText = `
        width: ${markerSize}px;
        height: ${markerSize}px;
        cursor: pointer;
        position: relative;
      `;
      
      // Main marker element
      const markerEl = document.createElement('div');
      markerEl.style.cssText = `
        width: 100%;
        height: 100%;
        background: ${event.banner_url ? `url(${event.banner_url}) center/cover,` : ''} linear-gradient(135deg, ${eventColor}, #e11d48);
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 4px 12px rgba(244, 63, 94, 0.5), 0 0 20px rgba(244, 63, 94, 0.3);
        transition: all 0.2s;
        ${isLive ? 'animation: pulse-event 2s ease-in-out infinite;' : ''}
      `;
      el.appendChild(markerEl);
      
      // Live badge for active events
      if (isLive) {
        const liveEl = document.createElement('div');
        liveEl.innerHTML = '🔴';
        liveEl.style.cssText = `
          position: absolute;
          top: -6px;
          right: -6px;
          font-size: 12px;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));
          animation: pulse 1s ease-in-out infinite;
        `;
        el.appendChild(liveEl);
      } else if (isUpcoming) {
        const upcomingEl = document.createElement('div');
        upcomingEl.innerHTML = '📅';
        upcomingEl.style.cssText = `
          position: absolute;
          top: -6px;
          right: -6px;
          font-size: 12px;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));
        `;
        el.appendChild(upcomingEl);
      }

      // Hover effect
      el.addEventListener('mouseenter', () => {
        markerEl.style.transform = 'scale(1.15)';
        markerEl.style.boxShadow = '0 6px 20px rgba(244, 63, 94, 0.7), 0 0 30px rgba(244, 63, 94, 0.5)';
      });
      el.addEventListener('mouseleave', () => {
        markerEl.style.transform = 'scale(1)';
        markerEl.style.boxShadow = '0 4px 12px rgba(244, 63, 94, 0.5), 0 0 20px rgba(244, 63, 94, 0.3)';
      });

      // Click handler
      el.addEventListener('click', () => {
        setSelectedEvent(event);
        setSelectedResource(null); // Clear resource selection
        if (map.current) {
          map.current.flyTo({
            center: [event.longitude, event.latitude],
            zoom: 14,
            duration: 2000,
          });
        }
      });

      const marker = new mapboxgl.Marker({ 
        element: el, 
        anchor: 'center',
      })
        .setLngLat([event.longitude, event.latitude])
        .addTo(map.current!);

      eventMarkers.current.push(marker);
    });
  }, [mapEvents, selectedType, emergencyMode]);

  // Opens the built-in GPS routing sheet (no external maps app)
  const startInternalDirections = useCallback((lat: number, lng: number, name: string) => {
    const destination = { lat, lng, name };
    setShowDirections(true);
    map.current?.flyTo({ center: [lng, lat], zoom: 13, duration: 1500 });

    if (userLocation) {
      routing.getDirections({ ...userLocation, name: mt('My Location') }, destination);
      return;
    }

    routing.setDestination(destination);
    if (!navigator.geolocation) {
      toast({ title: mt("Pick a starting point"), description: mt("Location is unavailable — choose an origin in the directions panel.") });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        routing.getDirections({ ...coords, name: mt('My Location') }, destination);
      },
      () => {
        toast({ title: mt("Pick a starting point"), description: mt("We could not get your location — choose an origin in the directions panel.") });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [routing, userLocation]);

  const getDirections = (resource: Resource) => {
    if (resource.latitude && resource.longitude) {
      startInternalDirections(resource.latitude, resource.longitude, resource.title);
    }
  };

  const getEventDirections = (event: MapEvent) => {
    startInternalDirections(event.latitude, event.longitude, event.title || 'Event');
  };

  const toggleBookmark = async (resource: Resource) => {
    if (!user) {
      toast({ title: mt("Sign in required"), description: mt("Sign in to save resources to your profile."), variant: 'destructive' });
      return;
    }
    if (bookmarkedIds.includes(resource.id)) {
      removeBookmarkMutation.mutate(resource.id);
    } else {
      bookmarkMutation.mutate(resource.id);
    }
  };

  const shareResource = async (resource: Resource) => {
    const basePath = emergencyMode ? '/emergency' : '/resources';
    const url = buildShareUrl(`${basePath}?id=${resource.id}`);
    const result = await shareOrCopy(url, resource.title);
    if (result === 'copied') {
      toast({ title: mt("Link copied!"), description: mt("Opens the Startup Factory Hub map zoomed to this resource") });
    }
  };

  return (
    <div className="relative w-full h-full bg-background overflow-hidden rounded-2xl">
      {/* Full Viewport Map */}
      <div ref={mapContainer} className="absolute inset-0 w-full h-full rounded-2xl" />
      {mapUnsupported && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/90 p-6">
          <div className="max-w-sm text-center space-y-2">
            <p className="font-semibold">{mt("The 3D map can't start in this browser")}</p>
            <p className="text-sm text-muted-foreground">
              {mt('It needs graphics acceleration (WebGL). Turn on "Use graphics acceleration when available" in your browser settings and reload, or open the site in Chrome.')}
            </p>
          </div>
        </div>
      )}
      
      {/* Control Buttons - Top Center on Desktop, Top Left on Mobile */}
      {/* Hide on mobile when menu is open to prevent overlap */}
      {!(isMobile && isLeftPanelOpen) && (
        <div className={cn(
          "absolute z-20 flex gap-2",
          isMobile 
            ? "top-16 left-4 flex-col" 
            : "top-4 left-24"
        )}>
        {/* Rotation Toggle Button */}
        <Button
          size="icon"
          onClick={() => setIsRotating(!isRotating)}
          className="backdrop-blur-2xl bg-black/60 border border-white/30 rounded-2xl hover:bg-black/70 transition-all text-white"
          title={isRotating ? mt("Pause rotation") : mt("Resume rotation")}
        >
          {isRotating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </Button>

        {/* Map Style Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              className="backdrop-blur-2xl bg-black/60 border border-white/30 rounded-2xl hover:bg-black/70 transition-all text-white"
              title={mt("Change map style")}
            >
              <Layers className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="backdrop-blur-2xl bg-black/80 border border-white/20">
            {(Object.keys(MAP_STYLES) as MapStyleType[]).map((styleKey) => {
              const style = MAP_STYLES[styleKey];
              const IconComponent = style.icon;
              return (
                <DropdownMenuItem
                  key={styleKey}
                  onClick={() => handleStyleChange(styleKey)}
                  className={cn(
                    "flex items-center gap-2 cursor-pointer",
                    mapStyle === styleKey && "bg-white/10"
                  )}
                >
                  <IconComponent className="w-4 h-4" />
                  <span>{mt(style.label)}</span>
                  {mapStyle === styleKey && (
                    <Badge variant="secondary" className="ml-auto text-xs">{mt("Active")}</Badge>
                  )}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* My Location Button */}
        <Button
          size="icon"
          onClick={requestUserLocation}
          disabled={isLocating}
          className="backdrop-blur-2xl bg-black/60 border border-white/30 rounded-2xl hover:bg-black/70 transition-all disabled:opacity-50 text-white"
          title={mt("Show my location")}
        >
          {isLocating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Locate className="w-4 h-4" />}
        </Button>

        {/* Tracking Session Button */}
        <Button
          size="icon"
          onClick={() => setShowTrackingDialog(true)}
          className={cn(
            "backdrop-blur-2xl border border-white/30 rounded-2xl hover:bg-white/20 dark:hover:bg-black/30 transition-all",
            trackingSessionId 
              ? "bg-green-500/20 border-green-500/50 text-green-400" 
              : "bg-black/60 text-white"
          )}
          title={trackingSessionId ? mt("Tracking session active") : mt("Start tracking session")}
        >
          <Radio className={cn("w-4 h-4", trackingSessionId && "animate-pulse")} />
        </Button>

        {/* Accelerator Location Button - Only show for accelerators with location */}
        {acceleratorLocation && !emergencyMode && (
          <Button
            size="icon"
            onClick={() => {
              if (map.current && acceleratorLocation) {
                // Remove existing accelerator marker
                if (acceleratorMarker.current) {
                  acceleratorMarker.current.remove();
                }
                
                // Create a special marker for accelerator HQ
                const el = document.createElement('div');
                el.innerHTML = `
                  <div style="position: relative;">
                    <div style="
                      width: 44px;
                      height: 44px;
                      background: ${acceleratorLocation.logo ? `url(${acceleratorLocation.logo}) center/cover,` : ''} linear-gradient(135deg, #10b981, #059669);
                      border: 3px solid #FFD700;
                      border-radius: 50%;
                      box-shadow: 0 4px 16px rgba(16, 185, 129, 0.5), 0 0 20px rgba(16, 185, 129, 0.3);
                      animation: pulse-glow 2s ease-in-out infinite;
                    "></div>
                    <div style="
                      position: absolute;
                      top: -6px;
                      right: -6px;
                      font-size: 16px;
                      filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));
                    ">🏢</div>
                  </div>
                `;
                
                acceleratorMarker.current = new mapboxgl.Marker({
                  element: el,
                  anchor: 'center',
                })
                  .setLngLat([acceleratorLocation.lng, acceleratorLocation.lat])
                  .setPopup(new mapboxgl.Popup().setHTML(`
                    <div style="padding: 8px;">
                      <strong>${acceleratorLocation.name}</strong>
                      <p style="color: #666; font-size: 12px; margin-top: 4px;">${mt('Your Accelerator HQ')}</p>
                    </div>
                  `))
                  .addTo(map.current);
                
                acceleratorMarker.current.togglePopup();
                
                map.current.flyTo({
                  center: [acceleratorLocation.lng, acceleratorLocation.lat],
                  zoom: 14,
                  duration: 2000,
                });
                
                toast({
                  title: mt("Accelerator Location"),
                  description: `Flying to ${acceleratorLocation.name}`,
                });
              }
            }}
            className="backdrop-blur-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 rounded-2xl hover:bg-emerald-500/30 transition-all"
            title={`Go to ${acceleratorLocation.name}`}
          >
            <Home className="w-4 h-4" />
          </Button>
        )}
        
        {/* Active trackers badge */}
        {trackingSessionId && trackedUsers.length > 0 && (
          <Badge className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full">
            {trackedUsers.length + 1}
          </Badge>
        )}
      </div>
      )}
      
      {/* User Tracking Markers */}
      <UserTrackingMarkers map={map.current} trackedUsers={trackedUsers} />
      
      {/* Single Toggle Button - works for both open and closed states */}
      {/* On mobile, hide when menu is open (use close button inside menu instead) */}
      {!(isMobile && isLeftPanelOpen) && (
        <Button
          size="icon"
          onClick={() => setIsLeftPanelOpen(!isLeftPanelOpen)}
          className={cn(
            "absolute top-4 z-20 backdrop-blur-2xl bg-black/60 border border-white/30 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] hover:bg-black/70 rounded-2xl text-white",
            // On mobile: always stay at left-4, don't move with panel
            isMobile ? "left-4" : (isLeftPanelOpen ? "left-[348px]" : "left-4")
          )}
          variant="ghost"
        >
          {isLeftPanelOpen && !isMobile ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </Button>
      )}

      {/* Left Side Sliding Panel */}
      <div 
        className={cn(
          "absolute top-2 bottom-2 z-[60] transition-all duration-300",
          isMobile ? "w-[calc(100%-16px)] left-2 right-2" : "w-80",
          isMobile 
            ? (isLeftPanelOpen ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0 pointer-events-none")
            : (isLeftPanelOpen ? "left-2" : "-left-[330px]")
        )}
      >
        <div className="resource-map-panel h-full backdrop-blur-3xl bg-black/60 border border-white/30 dark:border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] overflow-hidden flex flex-col rounded-3xl text-white">
          {/* Header */}
          <div className="p-4 border-b border-white/30 dark:border-white/20 backdrop-blur flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              {mt("Resources Map")}
            </h2>
            {/* Close button - inside menu on mobile */}
            {isMobile && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setIsLeftPanelOpen(false)}
                className="h-8 w-8 rounded-lg hover:bg-white/20"
              >
                <X className="w-5 h-5" />
              </Button>
            )}
          </div>

          {/* Search */}
          <div className="p-4 border-b border-white/30 dark:border-white/20 backdrop-blur">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={emergencyMode && language === 'es' ? 'Buscar recursos o direcciones...' : mt("Search resources or addresses...")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => addressSuggestions.length > 0 && setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                className="pl-10 bg-white/10 dark:bg-black/20 backdrop-blur-xl border-white/30 dark:border-white/20 focus:bg-white/20 dark:focus:bg-black/30 rounded-2xl placeholder:text-white/60 text-white"
              />
              
              {/* Address Suggestions Dropdown */}
              {showSuggestions && addressSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 backdrop-blur-2xl bg-white/20 dark:bg-black/40 border border-white/30 dark:border-white/20 rounded-xl shadow-lg overflow-hidden z-50">
                  <div className="p-2 text-xs text-muted-foreground uppercase tracking-wide border-b border-white/20">
                    <MapPinned className="w-3 h-3 inline mr-1" />
                    {mt("Address Results")}
                  </div>
                  {addressSuggestions.map((feature: any) => (
                    <button
                      key={feature.id}
                      onClick={() => handleAddressSelect(feature)}
                      className="w-full px-3 py-2 text-left hover:bg-white/20 dark:hover:bg-white/10 transition-colors border-b border-white/10 last:border-0"
                    >
                      <div className="font-medium text-sm">{feature.text}</div>
                      <div className="text-xs text-muted-foreground truncate">{feature.place_name}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {mt('Tip: Search addresses like "505 Howard St, San Francisco"')}
            </p>
          </div>

          {/* Categories */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 backdrop-blur">
            <div className="flex items-center justify-between mb-3 flex-shrink-0">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">{emergencyMode && language === 'es' ? 'Categorías' : mt("Categories")}</h3>
              <button
                onClick={() => {
                  const newVal = !showResourceMarkers;
                  setShowResourceMarkers(newVal);
                  if (map.current?.getLayer('resource-markers')) {
                    map.current.setLayoutProperty('resource-markers', 'visibility', newVal ? 'visible' : 'none');
                  }
                }}
                title={showResourceMarkers ? mt("Hide resource markers") : mt("Show resource markers")}
                className={cn(
                  "p-1.5 rounded-lg transition-colors",
                  showResourceMarkers
                    ? "text-muted-foreground hover:bg-white/10"
                    : "text-amber-400 bg-amber-500/10"
                )}
              >
                {showResourceMarkers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <ScrollArea className="h-full">
                <div>
                {/* Earth Intelligence Category */}
                {!hideEarthIntelligence && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { if (hasEarthAccess) setShowEarthLayers(!showEarthLayers); }}
                  className={cn(
                    "w-full justify-start gap-2 rounded-xl backdrop-blur-xl",
                    showEarthLayers && hasEarthAccess
                      ? "bg-emerald-500/20 border-l-4 border-emerald-500"
                      : "bg-white/5 dark:bg-black/10 hover:bg-white/10 dark:hover:bg-black/20",
                    !hasEarthAccess && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <Earth className="w-4 h-4 text-emerald-400" />
                  {mt("Earth Intelligence")}
                  {hasEarthAccess ? (
                    <Badge variant="outline" className="ml-auto text-[10px] border-emerald-500/50 text-emerald-400 px-1.5 py-0">
                      {mt("Active")}
                    </Badge>
                  ) : (
                    <Lock className="w-3 h-3 ml-auto text-muted-foreground" />
                  )}
                </Button>
                )}
              </div>

              {/* Earth Intelligence Panel */}
              {showEarthLayers && hasEarthAccess ? (
                <div className="mt-3 pt-3 border-t border-white/20 space-y-3 max-h-[min(42vh,360px)] overflow-y-auto pr-2">
                  {/* TerraStream Intelligence Toggle */}
                  <div className={cn(
                    "p-3 rounded-xl transition-all",
                    terraStreamEnabled
                      ? "bg-gradient-to-r from-emerald-500/20 to-emerald-500/20 border border-emerald-500/30"
                      : "bg-white/5 border border-white/10"
                  )}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                          <Layers className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div>
                          <span className="text-sm font-semibold text-emerald-300">{mt("TerraStream Layer")}</span>
                          <p className="text-[10px] text-muted-foreground">{mt("Environmental intelligence engine")}</p>
                        </div>
                      </div>
                      <Switch
                        checked={terraStreamEnabled}
                        onCheckedChange={setTerraStreamEnabled}
                      />
                    </div>
                    {terraStreamEnabled && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-[10px] text-emerald-400 font-medium">{mt("Enhanced Intelligence Active")}</span>
                      </div>
                    )}
                  </div>

                  {/* Land Surface / Land & Agriculture */}
                  <EarthCategorySection
                    icon={<Mountain className="w-3.5 h-3.5 text-emerald-400" />}
                    title={mt("Land Surface")}
                    datasets={earthDatasets.filter(d => d.category === 'land-surface')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                  />

                  {/* Precipitation / Climate */}
                  <EarthCategorySection
                    icon={<CloudRain className="w-3.5 h-3.5 text-emerald-400" />}
                    title={mt("Precipitation")}
                    datasets={earthDatasets.filter(d => d.category === 'precipitation')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                  />

                  {/* Temperature / Climate Trends */}
                  <EarthCategorySection
                    icon={<Thermometer className="w-3.5 h-3.5 text-red-400" />}
                    title={mt("Temperature")}
                    datasets={earthDatasets.filter(d => d.category === 'temperature')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                  />

                  {/* Ocean / Water Systems */}
                  <EarthCategorySection
                    icon={<Waves className="w-3.5 h-3.5 text-emerald-400" />}
                    title={mt("Water Systems")}
                    datasets={earthDatasets.filter(d => d.category === 'ocean')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                  />

                  {/* Severe Weather */}
                  <EarthCategorySection
                    icon={<CloudRain className="w-3.5 h-3.5 text-emerald-400" />}
                    title={mt("Severe Weather")}
                    datasets={earthDatasets.filter(d => d.category === 'weather')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                  />

                  {/* Seismic Activity */}
                  <EarthCategorySection
                    icon={<Mountain className="w-3.5 h-3.5 text-orange-400" />}
                    title={mt("Seismic Activity")}
                    datasets={earthDatasets.filter(d => d.category === 'seismic')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                    renderExtra={(d) => d.id === 'ds-firms' ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] uppercase tracking-wider text-muted-foreground w-14">{mt("Days")}</span>
                          <div className="flex flex-1 gap-1">
                            {[1, 2, 3, 7].map(n => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setFirmsDays(n)}
                                className={`flex-1 text-[11px] py-1 rounded-md border transition-colors ${
                                  firmsDays === n
                                    ? 'bg-orange-500/30 border-orange-400/60 text-orange-100'
                                    : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                                }`}
                              >{n}d</button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] uppercase tracking-wider text-muted-foreground w-14">{mt("Region")}</span>
                          <select
                            value={firmsRegion}
                            onChange={(e) => setFirmsRegion(e.target.value as any)}
                            className="flex-1 text-[11px] py-1 px-2 rounded-md bg-white/5 border border-white/10 text-white/90 focus:outline-none focus:border-orange-400/60"
                          >
                            <option value="world">{mt("World")}</option>
                            <option value="americas">{mt("Americas")}</option>
                            <option value="europe">{mt("Europe")}</option>
                            <option value="africa">{mt("Africa")}</option>
                            <option value="seasia">{mt("S/SE Asia")}</option>
                            <option value="oceania">{mt("Oceania")}</option>
                          </select>
                        </div>
                        <div className="text-[10px] text-muted-foreground flex items-center justify-between pt-0.5">
                          <span>Source: VIIRS SNPP 375m NRT</span>
                          <span className="text-orange-300/90">
                            {firmsLoading ? 'Loading…' : `${firmsCount.toLocaleString()} fires`}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  />


                  {/* Energy & Resources (TerraStream only) */}
                  {terraStreamEnabled && (
                    <EarthCategorySection
                      icon={<Sun className="w-3.5 h-3.5 text-amber-400" />}
                      title={mt("Energy & Resources")}
                      datasets={earthDatasets.filter(d => d.category === 'energy')}
                      onToggle={toggleDataset}
                      onOpacity={setDatasetOpacity}
                      terraStreamEnabled={terraStreamEnabled}
                    />
                  )}

                  {/* Built Environment & Risk (TerraStream only) */}
                  {terraStreamEnabled && (
                    <EarthCategorySection
                      icon={<Building className="w-3.5 h-3.5 text-rose-400" />}
                      title={mt("Built Environment & Risk")}
                      datasets={earthDatasets.filter(d => d.category === 'risk')}
                      onToggle={toggleDataset}
                      onOpacity={setDatasetOpacity}
                      terraStreamEnabled={terraStreamEnabled}
                    />
                  )}

                  {/* Satellite Imagery */}
                  <EarthCategorySection
                    icon={<Earth className="w-3.5 h-3.5 text-emerald-400" />}
                    title={mt("Satellite Imagery")}
                    datasets={earthDatasets.filter(d => d.category === 'satellite-imagery')}
                    onToggle={toggleDataset}
                    onOpacity={setDatasetOpacity}
                    terraStreamEnabled={terraStreamEnabled}
                  />

                  {/* Logistics category */}
                  <div>
                    <h3 className="text-sm font-medium mb-3 text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                      <Ship className="w-3.5 h-3.5 text-emerald-400" />
                      {mt("Logistics")}
                    </h3>
                    <AISControlPanel
                      isEnabled={ais.isEnabled}
                      onToggle={ais.toggle}
                      isRefreshing={ais.isRefreshing}
                      autoRefresh={ais.autoRefresh}
                      onAutoRefreshChange={ais.setAutoRefresh}
                      refreshInterval={ais.refreshInterval}
                      onRefreshIntervalChange={ais.setRefreshInterval}
                      onManualRefresh={ais.fetchVessels}
                      vesselCount={ais.vessels.length}
                      totalCount={ais.allVesselsCount}
                      lastFetch={ais.lastFetch}
                      error={ais.error}
                      filters={ais.filters}
                      onFiltersChange={ais.setFilters}
                    />
                  </div>

                  {/* Urban Infrastructure category */}
                  <div>
                    <h3 className="text-sm font-medium mb-3 text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-slate-400" />
                      {mt("Urban Infrastructure")}
                    </h3>
                    <div className="space-y-3">
                      {/* 3D Buildings toggle */}
                      <div className="p-3 rounded-xl bg-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                              <Building className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-sm font-medium truncate block">{mt("3D Buildings")}</span>
                              <p className="text-xs text-muted-foreground">{mt("OpenStreetMap extruded buildings (zoom 14+)")}</p>
                            </div>
                          </div>
                          <Switch
                            checked={show3DBuildings}
                            onCheckedChange={setShow3DBuildings}
                            className="flex-shrink-0 ml-2"
                          />
                        </div>
                      </div>

                      {/* Live Traffic toggle */}
                      <div className="p-3 rounded-xl bg-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                              <Car className="w-4 h-4 text-amber-400" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-sm font-medium truncate block">{mt("Live Traffic")}</span>
                              <p className="text-xs text-muted-foreground">{mt("Mapbox real-time congestion data")}</p>
                            </div>
                          </div>
                          <Switch
                            checked={showTraffic}
                            onCheckedChange={setShowTraffic}
                            className="flex-shrink-0 ml-2"
                          />
                        </div>
                      </div>

                      {/* Security (CCTV) toggle — Corporate tier only */}
                      <div className="p-3 rounded-xl bg-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                              <ShieldCheck className="w-4 h-4 text-red-400" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-sm font-medium truncate block">{mt("Security")}</span>
                              <p className="text-xs text-muted-foreground">
                                {hasSecurityAccess
                                  ? mt("Live CCTV surveillance feeds (zoom 10+)")
                                  : mt("Corporate subscribers only")}
                              </p>
                            </div>
                          </div>
                          <Switch
                            checked={showCCTV && hasSecurityAccess}
                            onCheckedChange={(v) => {
                              if (!hasSecurityAccess) {
                                window.location.href = '/dashboard?tab=membership';
                                return;
                              }
                              setShowCCTV(v);
                            }}
                            disabled={!hasSecurityAccess || membershipLoading}
                            className="flex-shrink-0 ml-2"
                          />
                        </div>
                        {!hasSecurityAccess && (
                          <Badge variant="outline" className="text-xs bg-amber-500/10 border-amber-500/40 text-amber-300">
                            {mt("Upgrade to Corporate to unlock")}
                          </Badge>
                        )}
                        {hasSecurityAccess && showCCTV && camerasLoading && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            {mt("Loading feeds...")}
                          </div>
                        )}
                        {hasSecurityAccess && showCCTV && trafficCameras.length > 0 && (
                          <Badge variant="outline" className="text-xs bg-red-500/20 border-red-500/50 text-red-400">
                            {trafficCameras.length} feeds in view
                          </Badge>
                        )}
                      </div>

                      {/* Transit Vehicles toggle */}
                      <div className="p-3 rounded-xl bg-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                              <Bus className="w-4 h-4 text-emerald-400" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-sm font-medium truncate block">{mt("Transit Vehicles")}</span>
                              <p className="text-xs text-muted-foreground">{mt("Real-time GTFS buses & trains (zoom 10+)")}</p>
                            </div>
                          </div>
                          <Switch
                            checked={showTransitVehicles}
                            onCheckedChange={setShowTransitVehicles}
                            className="flex-shrink-0 ml-2"
                          />
                        </div>
                        {showTransitVehicles && vehiclesLoading && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            {mt("Loading vehicles...")}
                          </div>
                        )}
                        {showTransitVehicles && transitVehicles.length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="text-xs bg-emerald-500/20 border-emerald-500/50 text-emerald-400">
                              {transitVehicles.filter(v => v.vehicleType === 'bus').length} buses
                            </Badge>
                            <Badge variant="outline" className="text-xs bg-orange-500/20 border-orange-500/50 text-orange-400">
                              {transitVehicles.filter(v => v.vehicleType === 'train').length} trains
                            </Badge>
                            {transitVehicles.filter(v => v.vehicleType === 'tram').length > 0 && (
                              <Badge variant="outline" className="text-xs bg-emerald-500/20 border-emerald-500/50 text-emerald-400">
                                {transitVehicles.filter(v => v.vehicleType === 'tram').length} trams
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Traffic Sensors toggle — hidden for now */}

                      {/* Offline Maps toggle */}
                      <div className="p-3 rounded-xl bg-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                              <WifiOff className="w-4 h-4 text-emerald-400" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-sm font-medium truncate block">{mt("Offline Maps")}</span>
                              <p className="text-xs text-muted-foreground">
                                {offlineMaps.detectedCountry
                                  ? `Auto-cache ${offlineMaps.detectedCountry} region tiles`
                                  : mt("Download maps for offline navigation")}
                              </p>
                            </div>
                          </div>
                          <Switch
                            checked={offlineMaps.isEnabled}
                            onCheckedChange={offlineMaps.toggleOffline}
                            className="flex-shrink-0 ml-2"
                          />
                        </div>
                        {offlineMaps.isDownloading && (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Download className="w-3 h-3 animate-bounce" />
                              Downloading tiles... {offlineMaps.downloadProgress}%
                            </div>
                            <Progress value={offlineMaps.downloadProgress} className="h-1.5" />
                          </div>
                        )}
                        {offlineMaps.isEnabled && !offlineMaps.isDownloading && offlineMaps.downloadedRegion && (
                          <div className="space-y-1.5">
                            <Badge variant="outline" className="text-xs bg-emerald-500/20 border-emerald-500/50 text-emerald-400">
                              {offlineMaps.downloadedRegion.countryName} · {offlineMaps.downloadedRegion.tileCount.toLocaleString()} tiles · {Math.round(offlineMaps.downloadedRegion.sizeBytes / (1024 * 1024))}MB
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs text-muted-foreground hover:text-destructive gap-1 px-2"
                              onClick={offlineMaps.clearOfflineData}
                            >
                              <Trash2 className="w-3 h-3" />
                              {mt("Clear cache")}
                            </Button>
                          </div>
                        )}
                        {offlineMaps.isEnabled && !offlineMaps.isOnline && (
                          <Badge variant="outline" className="text-xs bg-amber-500/20 border-amber-500/50 text-amber-400 animate-pulse">
                            📡 Offline mode active
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : selectedType === 'workplace' ? (
                <div className="mt-4 pt-4 border-t border-white/20">
                  {!isSubscribed ? (
                    /* Lock overlay for non-subscribers */
                    <div className="text-center py-6 space-y-3">
                      <div className="w-16 h-16 mx-auto rounded-2xl bg-muted/20 flex items-center justify-center">
                        <Lock className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <h4 className="font-semibold">Subscription Required</h4>
                      <p className="text-xs text-muted-foreground px-2">
                        Subscribe to any SFH plan to unlock access to Startup Factory Hub workspaces across 130+ countries and 5,600+ locations.
                      </p>
                      <Button
                        size="sm"
                        className="w-full gap-2 rounded-xl"
                        onClick={() => {
                          // Navigate to profile subscription tab
                          window.location.href = '/dashboard?tab=profile&subtab=subscription';
                        }}
                      >
                        <Star className="w-4 h-4" />
                        View Plans
                      </Button>
                    </div>
                  ) : (
                    /* Subscribed: show workspace filters and cards */
                    <div className="space-y-3">
                      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">{mt("Office Type")}</h3>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { value: null, label: 'All' },
                          { value: 'hot_desk', label: 'Hot Desk' },
                          { value: 'private_office', label: 'Private' },
                          { value: 'meeting_room', label: 'Meeting' },
                          { value: 'coworking', label: 'Coworking' },
                        ].map((opt) => (
                          <Button
                            key={opt.value || 'all'}
                            size="sm"
                            variant={regusOfficeType === opt.value ? 'default' : 'ghost'}
                            onClick={() => setRegusOfficeType(opt.value)}
                            className={cn(
                              "text-xs rounded-lg px-2 py-1 h-7",
                              regusOfficeType === opt.value 
                                ? "bg-primary/90" 
                                : "bg-white/5 hover:bg-white/10"
                            )}
                          >
                            {mt(opt.label)}
                          </Button>
                        ))}
                      </div>
                      
                      {/* Search within workspaces */}
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                        <Input
                          placeholder="Search city or name..."
                          value={regusSearch}
                          onChange={(e) => setRegusSearch(e.target.value)}
                          className="pl-8 h-8 text-xs bg-white/10 dark:bg-black/20 border-white/30 rounded-xl"
                        />
                      </div>

                      {/* Results count */}
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs bg-emerald-500/20 border-emerald-500/50 text-emerald-400">
                          {regusLoading ? '...' : `${regusLocations?.length || 0} locations`}
                        </Badge>
                      </div>

                      {/* Workspace cards */}
                      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                        {regusLoading ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                          </div>
                        ) : regusLocations?.length === 0 ? (
                          <p className="text-xs text-muted-foreground text-center py-4">No workspaces found</p>
                        ) : (
                          regusLocations?.map((ws) => (
                            <HubsWorkspaceCard
                              key={ws.id}
                              workspace={ws}
                              isSelected={selectedWorkspace?.id === ws.id}
                              onSelect={() => {
                                setSelectedWorkspace(ws);
                                if (map.current && ws.latitude && ws.longitude) {
                                  map.current.flyTo({
                                    center: [ws.longitude, ws.latitude],
                                    zoom: 14,
                                    duration: 2000,
                                  });
                                }
                              }}
                              onBook={() => {
                                setBookingWorkspace(ws);
                                setShowBookingModal(true);
                              }}
                              compact
                            />
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              
              {/* Emergency Resource Categories */}
              <div className={cn(
                "mt-3 pt-3 border-t border-white/20 pb-3",
                emergencyMode ? "grid grid-cols-2 gap-1 pr-1" : "space-y-1 pr-2"
              )}>
                <Button
                  variant={selectedType === null ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => { setSelectedType(null); setSelectedWorkspace(null); }}
                  className={cn(
                    "w-full justify-start gap-2 rounded-xl backdrop-blur-xl",
                    emergencyMode && "col-span-2 h-8 text-xs rounded-lg",
                    selectedType === null ? "bg-primary/90" : "bg-white/5 dark:bg-black/10 hover:bg-white/10 dark:hover:bg-black/20"
                  )}
                >
                  {!emergencyMode && <div className="w-2 h-2 rounded-full bg-current" />}
                  {emergencyMode && language === 'es' ? 'Todos los Recursos' : mt("All Resources")}
                  {!emergencyMode && typeCounts && (
                    <span className="ml-auto text-[11px] tabular-nums opacity-70">
                      {Object.values(typeCounts).reduce((a, b) => a + b, 0)}
                    </span>
                  )}
                </Button>
                {(Object.keys(RESOURCE_CONFIG) as ResourceType[])
                  .filter(type => type !== 'perk')
                  .filter(type => type === 'workplace' || !typeCounts || (typeCounts[type] || 0) > 0 || selectedType === type)
                  .sort((a, b) => {
                    if (a === 'workplace') return 1;
                    if (b === 'workplace') return -1;
                    return (typeCounts?.[b] || 0) - (typeCounts?.[a] || 0);
                  })
                  .map((type) => {
                  const config = RESOURCE_CONFIG[type];
                  const Icon = config.icon;
                  const isSelected = selectedType === type;
                  const isWorkplace = type === 'workplace';
                  const isHidden = hiddenTypes.has(type);
                  const count = typeCounts?.[type] ?? 0;
                  return (
                    <div
                      key={type}
                      className={cn(
                        "w-full flex items-center backdrop-blur-xl",
                        emergencyMode ? "h-8 gap-0.5 rounded-lg pr-0.5" : "gap-1 rounded-xl pr-1",
                        isSelected
                          ? "bg-white/20 dark:bg-black/30 border-l-4"
                          : "bg-white/5 dark:bg-black/10 hover:bg-white/10 dark:hover:bg-black/20",
                        isHidden && "opacity-50"
                      )}
                      style={isSelected ? { borderLeftColor: config.color } : {}}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setSelectedType(type); setSelectedResource(null); setSelectedEvent(null); setSelectedWorkspace(null); }}
                        className={cn(
                          "flex-1 min-w-0 justify-start bg-transparent hover:bg-transparent",
                          emergencyMode ? "h-8 gap-1 px-1.5 text-[11px]" : "gap-2 px-2"
                        )}
                      >
                        {!emergencyMode && <Icon className="w-4 h-4 shrink-0" style={{ color: config.color }} />}
                        <span className="truncate text-left">{config.label}</span>
                        {isWorkplace && !isSubscribed && (
                          <Lock className="w-3 h-3 ml-auto shrink-0 text-muted-foreground" />
                        )}
                        {!isWorkplace && count > 0 && (
                          <span className="ml-auto text-[11px] tabular-nums text-muted-foreground shrink-0">
                            {count}
                          </span>
                        )}
                      </Button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHiddenTypes(prev => {
                            const next = new Set(prev);
                            if (next.has(type)) next.delete(type); else next.add(type);
                            return next;
                          });
                        }}
                        title={isHidden ? mt("Show on map") : mt("Hide from map")}
                        className={cn(
                          "rounded-md hover:bg-white/10 shrink-0 text-muted-foreground",
                          emergencyMode ? "p-0.5" : "p-1"
                        )}
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Online Resources — they have no physical location, so they are
                  presented here as cards instead of map pins. `resources` already
                  carries the panel's search + category filters (useResources),
                  so this list follows both automatically. */}
              {(() => {
                const onlineResources = (resources || []).filter(r => r.location_type === 'online');
                if (onlineResources.length === 0) return null;
                return (
                  <div className="mt-3 pt-3 border-t border-white/20 pr-2">
                    <div className="flex items-center gap-2 mb-2 px-1">
                      <Globe2 className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-sm font-semibold">{mt("Online Resources")}</h3>
                      <Badge variant="outline" className="ml-auto text-[11px] bg-emerald-500/20 border-emerald-500/50 text-emerald-400">
                        {onlineResources.length}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      {onlineResources.map((resource) => {
                        const config = RESOURCE_CONFIG[resource.resource_type];
                        const Icon = config.icon;
                        return (
                          <Card
                            key={resource.id}
                            className="tech-card border-0 w-full cursor-pointer hover:ring-1"
                            style={{ '--tw-ring-color': config.color } as any}
                            onClick={() => setSelectedResource(resource)}
                          >
                            <CardContent className="p-3">
                              <div className="flex items-start gap-2">
                                {resource.logo_url ? (
                                  <img src={resource.logo_url} alt="" className="w-8 h-8 rounded-md object-cover shrink-0" />
                                ) : (
                                  <div
                                    className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: config.color }}
                                  >
                                    <Icon className="w-4 h-4 text-white" />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-medium text-sm [overflow-wrap:anywhere]">{resource.title}</h4>
                                  <span className="text-[11px] font-medium" style={{ color: config.color }}>{config.label}</span>
                                  {resource.is_official_partner && (
                                    <span className="text-[10px] text-amber-400 ml-1">⭐ {mt('Partner')}</span>
                                  )}
                                  {resource.description && (
                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 [overflow-wrap:anywhere]">{resource.description}</p>
                                  )}
                                  {resource.website_url && (
                                    <a
                                      href={resource.website_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline mt-1"
                                    >
                                      {mt("Visit website")} <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
              
              </ScrollArea>
            </div>
            
            {/* Add Resource Button - directly after categories */}
            {selectedType !== 'workplace' && (
            <Button 
              onClick={() => {
                if (isMobile) setIsLeftPanelOpen(false);
                setShowAddDialog(true);
              }} 
              className="relative z-10 w-full gap-2 backdrop-blur-xl bg-primary/90 hover:bg-primary border border-white/20 rounded-2xl mt-4 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              {emergencyMode && language === 'es' ? 'Agregar Recurso' : mt("Add Resource")}
            </Button>
            )}
          </div>
        </div>
      </div>

      {/* Route Selection Sheet (bottom slide-up) */}
      {showDirections && !isNavigating && (
        <RouteSelectionSheet
          origin={routing.origin}
          destination={routing.destination}
          routes={routing.routes}
          selectedRouteIndex={routing.selectedRouteIndex}
          isLoadingRoute={routing.isLoadingRoute}
          routeError={routing.routeError}
          favorites={favorites}
          searchHistory={searchHistory}
          routeHistory={routeHistory}
          onSetOrigin={routing.setOrigin}
          onSetDestination={routing.setDestination}
          onSelectRoute={routing.setSelectedRouteIndex}
          onGetDirections={routing.getDirections}
          onStartNavigation={() => {
            if (routing.selectedRoute && routing.origin && routing.destination) {
              navMemory.saveNavigation(routing.origin, routing.destination, routing.selectedRouteIndex, avoidTolls);
              saveRoute({
                origin_name: routing.origin.name || 'Origin',
                origin_lat: routing.origin.lat,
                origin_lng: routing.origin.lng,
                destination_name: routing.destination.name || 'Destination',
                destination_lat: routing.destination.lat,
                destination_lng: routing.destination.lng,
                distance_meters: routing.selectedRoute.distance,
                duration_seconds: routing.selectedRoute.duration,
                avoid_tolls: avoidTolls,
              });
              setIsNavigating(true);
            }
          }}
          onClearRoute={routing.clearRoute}
          onAddFavorite={addFavorite}
          onRemoveFavorite={removeFavorite}
          onClose={() => { setShowDirections(false); routing.clearRoute(); }}
          onSaveRoute={saveRoute}
          onClearHistory={clearSearchHistory}
          onSelectHistoryItem={(item) => {
            if (item.result_lat && item.result_lng) {
              routing.setDestination({ lat: item.result_lat, lng: item.result_lng, name: item.result_name || item.query });
              if (map.current) map.current.flyTo({ center: [item.result_lng, item.result_lat], zoom: 14, duration: 2000 });
            }
          }}
          onSelectRouteHistory={(item) => {
            routing.getDirections(
              { lat: item.origin_lat, lng: item.origin_lng, name: item.origin_name },
              { lat: item.destination_lat, lng: item.destination_lng, name: item.destination_name }
            );
          }}
          avoidTolls={avoidTolls}
          onToggleTolls={() => setAvoidTolls(!avoidTolls)}
          map={map.current}
        />
      )}

      {/* Real-time GPS Navigation Mode */}
      {isNavigating && routing.selectedRoute && routing.origin && routing.destination && (
        <NavigationMode
          map={map.current}
          route={routing.selectedRoute}
          origin={routing.origin}
          destination={routing.destination}
          onExit={() => {
            setIsNavigating(false);
            navMemory.clearNavigation();
            routing.clearRoute();
          }}
          onCacheRouteTiles={offlineMaps.cacheRouteTiles}
        />
      )}

      <MapZoomControls map={map.current} />

      {/* Map Command Center - Search + Studio + Perks */}
      <MapCommandCenter
        map={map.current}
        perks={resources?.filter(r => r.resource_type === 'perk') || []}
        allResources={resources || []}
        onPlaySession={(session) => {
          setSelectedCamera(null);
          setPlaybackSession(session);
        }}
        onSelectResource={(resource) => {
          setSelectedResource(resource);
          if (map.current && resource.latitude && resource.longitude) {
            map.current.flyTo({
              center: [resource.longitude, resource.latitude],
              zoom: 12,
              duration: 2000,
            });
          }
        }}
        isLeftPanelOpen={isLeftPanelOpen}
        onOpenDirections={() => setShowDirections(true)}
        onSaveSearch={addSearch}
        onSaveFavorite={(loc) => addFavorite(loc)}
      />

      {/* Right Side Panel - Resource Details (Slide In) */}
      <div 
        className={cn(
          "absolute right-2 top-2 bottom-2 w-96 z-20 transition-all duration-300",
          selectedResource ? "translate-x-0 opacity-100" : "translate-x-full opacity-0 pointer-events-none"
        )}
      >
        <div className="resource-map-panel h-full backdrop-blur-3xl bg-black/60 border border-white/30 dark:border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] overflow-hidden flex flex-col rounded-3xl text-white">
          {selectedResource && (
            <>
              <div className="p-4 border-b border-white/30 dark:border-white/20 backdrop-blur">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <Badge 
                        className="backdrop-blur-xl rounded-xl" 
                        style={{ 
                          backgroundColor: RESOURCE_CONFIG[selectedResource.resource_type].color,
                          color: 'white'
                        }}
                      >
                        {RESOURCE_CONFIG[selectedResource.resource_type].label}
                      </Badge>
                      {selectedResource.is_official_partner && (
                        <Badge className="bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-semibold rounded-xl flex items-center gap-1">
                          <span>⭐</span> Official Partner
                        </Badge>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold">{selectedResource.title}</h3>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedResource(null)}
                    className="shrink-0 backdrop-blur-xl bg-white/10 dark:bg-black/20 hover:bg-white/20 dark:hover:bg-black/30 rounded-xl"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                {selectedResource.logo_url ? (
                  <img 
                    src={selectedResource.logo_url} 
                    alt="" 
                    className="w-full h-32 rounded-2xl object-contain bg-white p-4 mb-3" 
                  />
                ) : (
                  <div 
                    className="w-full h-32 rounded-2xl mb-3 flex items-center justify-center"
                    style={{ 
                      background: `linear-gradient(135deg, ${RESOURCE_CONFIG[selectedResource.resource_type].color}, ${RESOURCE_CONFIG[selectedResource.resource_type].color}99)` 
                    }}
                  >
                    {(() => {
                      const Icon = RESOURCE_CONFIG[selectedResource.resource_type].icon;
                      return <Icon className="w-12 h-12 text-white/80" />;
                    })()}
                  </div>
                )}
              </div>

              <ScrollArea className="flex-1">
                <div className="p-4 space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {selectedResource.description}
                  </p>

                  {selectedResource.location_type === 'physical' && selectedResource.address && (
                    <div className="flex items-start gap-2 text-sm">
                      <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <p>{selectedResource.address}</p>
                        <p className="text-muted-foreground">
                          {selectedResource.city}, {selectedResource.country}
                        </p>
                      </div>
                    </div>
                  )}
                  
                  {selectedResource.location_type !== 'physical' && (
                    <Badge variant="outline" className="backdrop-blur-xl rounded-xl">{mt("Online Resource")}</Badge>
                  )}

                  <div className="flex flex-col gap-2 pt-2">
                    {selectedResource.latitude && selectedResource.longitude && (
                       <Button 
                        size="sm" 
                        variant="outline" 
                        className="gap-2 backdrop-blur-2xl bg-white/10 dark:bg-black/20 border-white/30 dark:border-white/20 hover:bg-white/20 dark:hover:bg-black/30 w-full justify-start rounded-xl" 
                        onClick={() => getDirections(selectedResource)}
                      >
                        <Navigation className="w-4 h-4" />
                        {mt("Get Directions")}
                      </Button>
                    )}
                    {selectedResource.website_url && (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="gap-2 backdrop-blur-2xl bg-white/10 dark:bg-black/20 border-white/30 dark:border-white/20 hover:bg-white/20 dark:hover:bg-black/30 w-full justify-start rounded-xl" 
                        asChild
                      >
                        <a href={selectedResource.website_url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-4 h-4" />
                          {mt("Visit Website")}
                        </a>
                      </Button>
                    )}
                    {emergencyMode && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-2 backdrop-blur-2xl bg-emerald-500/20 dark:bg-emerald-500/10 border-emerald-400/40 hover:bg-emerald-500/30 w-full justify-start rounded-xl"
                        onClick={async () => {
                          const { data, error } = await supabase.rpc('confirm_emergency_resource', { _resource_id: selectedResource.id });
                          if (error) { toast({ title: 'Could not confirm', description: error.message, variant: 'destructive' }); return; }
                          toast({ title: 'Resource confirmed', description: `${data} confirmations so far. Thank you for verifying.` });
                          refetchResources();
                        }}
                      >
                        <Check className="w-4 h-4" />
                        Verify this resource ({selectedResource.confirmations_count ?? 0})
                      </Button>
                    )}
                    <Button 
                      size="sm" 
                      variant="outline" 
                      disabled={bookmarkMutation.isPending || removeBookmarkMutation.isPending}
                      className={cn(
                        "gap-2 backdrop-blur-2xl border-white/30 dark:border-white/20 w-full justify-start rounded-xl",
                        bookmarkedIds.includes(selectedResource.id)
                          ? "bg-primary/20 hover:bg-primary/30 border-primary/40 text-primary"
                          : "bg-white/10 dark:bg-black/20 hover:bg-white/20 dark:hover:bg-black/30"
                      )}
                      onClick={() => toggleBookmark(selectedResource)}
                    >
                      <Bookmark className={cn("w-4 h-4", bookmarkedIds.includes(selectedResource.id) && "fill-current")} />
                      {bookmarkedIds.includes(selectedResource.id) ? mt("Saved to profile") : mt("Bookmark")}
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="gap-2 backdrop-blur-2xl bg-white/10 dark:bg-black/20 border-white/30 dark:border-white/20 hover:bg-white/20 dark:hover:bg-black/30 w-full justify-start rounded-xl"
                      onClick={() => shareResource(selectedResource)}
                    >
                      <Share2 className="w-4 h-4" />
                      {mt("Share Resource")}
                    </Button>

                    {/* Contact Information */}
                    {selectedResource.contact_email && (
                      <div className="mt-4 p-4 rounded-2xl backdrop-blur-2xl bg-white/10 dark:bg-black/20 border border-white/30 dark:border-white/20">
                        <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                          <Mail className="w-4 h-4" />
                          {mt("Contact Information")}
                        </h4>
                        <div className="space-y-2 text-sm">
                          {selectedResource.title === 'Nasdaq Interns Match' && (
                            <>
                              <div>
                                <p className="text-muted-foreground text-xs mb-1">{mt("Media Inquiries:")}</p>
                                <a 
                                  href="mailto:media@theCenter.nasdaq.org" 
                                  className="text-primary hover:underline"
                                >
                                  media@theCenter.nasdaq.org
                                </a>
                              </div>
                              <div>
                                <p className="text-muted-foreground text-xs mb-1">{mt("Partnership Opportunities:")}</p>
                                <a 
                                  href="mailto:partners@theCenter.nasdaq.org" 
                                  className="text-primary hover:underline"
                                >
                                  partners@theCenter.nasdaq.org
                                </a>
                              </div>
                              <div>
                                <p className="text-muted-foreground text-xs mb-1">{mt("Event Inquiries:")}</p>
                                <a 
                                  href="mailto:events@theCenter.nasdaq.org" 
                                  className="text-primary hover:underline"
                                >
                                  events@theCenter.nasdaq.org
                                </a>
                              </div>
                            </>
                          )}
                          {selectedResource.title !== 'Nasdaq Interns Match' && (
                            <a 
                              href={`mailto:${selectedResource.contact_email}`} 
                              className="text-primary hover:underline"
                            >
                              {selectedResource.contact_email}
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </div>
      </div>

      {/* Right Side Panel - Event Details (Slide In) */}
      <div 
        className={cn(
          "absolute right-2 top-2 bottom-2 w-96 z-10 transition-all duration-300",
          selectedEvent && !selectedResource ? "translate-x-0 opacity-100" : "translate-x-full opacity-0 pointer-events-none"
        )}
      >
        <div className="h-full backdrop-blur-3xl bg-white/10 dark:bg-black/20 border border-white/30 dark:border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] overflow-hidden flex flex-col rounded-3xl">
          {selectedEvent && (
            <>
              <div className="p-4 border-b border-white/30 dark:border-white/20 backdrop-blur">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {(() => {
                        const now = new Date();
                        const startDate = new Date(selectedEvent.start_date);
                        const isLive = now >= startDate && now <= new Date(selectedEvent.end_date);
                        return isLive ? (
                          <Badge className="bg-rose-500 text-white rounded-xl flex items-center gap-1">
                            <span className="animate-pulse">🔴</span> LIVE EVENT
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/30 rounded-xl">
                            📅 {mt('Upcoming Event')}
                          </Badge>
                        );
                      })()}
                    </div>
                    <h3 className="text-lg font-semibold">{selectedEvent.title}</h3>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedEvent(null)}
                    className="shrink-0 backdrop-blur-xl bg-white/10 dark:bg-black/20 hover:bg-white/20 dark:hover:bg-black/30 rounded-xl"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                {selectedEvent.banner_url && (
                  <img 
                    src={selectedEvent.banner_url} 
                    alt="" 
                    className="w-full h-32 rounded-2xl object-cover mb-3" 
                  />
                )}
              </div>

              <ScrollArea className="flex-1">
                <div className="p-4 space-y-4">
                  {selectedEvent.description && (
                    <p className="text-sm text-muted-foreground">
                      {selectedEvent.description}
                    </p>
                  )}

                  {/* Date & Time */}
                  <div className="flex items-start gap-2 text-sm">
                    <Clock className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium">{format(new Date(selectedEvent.start_date), 'PPP')}</p>
                      <p className="text-muted-foreground">
                        {format(new Date(selectedEvent.start_date), 'p')} - {format(new Date(selectedEvent.end_date), 'p')}
                      </p>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                    <div>
                      <p>{selectedEvent.location}</p>
                      {selectedEvent.city && selectedEvent.country && (
                        <p className="text-muted-foreground">
                          {selectedEvent.city}, {selectedEvent.country}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Attendees */}
                  <div className="flex items-center gap-2 text-sm">
                    <Users2 className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>
                      {selectedEvent.attendee_count || 0}
                      {selectedEvent.max_attendees && ` / ${selectedEvent.max_attendees}`} {mt('Attendees')}
                    </span>
                  </div>

                  {/* Organizer */}
                  {selectedEvent.organizer && (
                    <div className="p-3 rounded-xl backdrop-blur-xl bg-white/5 border border-white/10">
                      <p className="text-xs text-muted-foreground mb-1">{mt("Organized by")}</p>
                      <p className="font-medium">{selectedEvent.organizer.full_name}</p>
                    </div>
                  )}

                  <div className="flex flex-col gap-3 pt-2">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="gap-2 backdrop-blur-2xl bg-white/10 dark:bg-black/20 border-white/30 dark:border-white/20 hover:bg-white/20 dark:hover:bg-black/30 w-full justify-start rounded-xl" 
                      onClick={() => getEventDirections(selectedEvent)}
                    >
                      <Navigation className="w-4 h-4" />
                      {mt("Get Directions")}
                    </Button>

                    {/* RSVP Buttons */}
                    {user ? (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">{mt("RSVP to this event")}</p>
                        <div className="grid grid-cols-3 gap-2">
                          <Button
                            size="sm"
                            variant={userEventStatus === 'going' ? 'default' : 'outline'}
                            className={cn(
                              "gap-1 rounded-xl text-xs",
                              userEventStatus === 'going' && "bg-green-500 hover:bg-green-600 text-white"
                            )}
                            onClick={() => handleEventAttendance('going')}
                            disabled={isUpdatingRsvp || (selectedEvent.max_attendees && (selectedEvent.attendee_count || 0) >= selectedEvent.max_attendees && userEventStatus !== 'going')}
                          >
                            <Users2 className="w-3 h-3" />
                            {mt("Going")}
                          </Button>
                          <Button
                            size="sm"
                            variant={userEventStatus === 'maybe' ? 'default' : 'outline'}
                            className={cn(
                              "gap-1 rounded-xl text-xs",
                              userEventStatus === 'maybe' && "bg-amber-500 hover:bg-amber-600 text-white"
                            )}
                            onClick={() => handleEventAttendance('maybe')}
                            disabled={isUpdatingRsvp}
                          >
                            {mt("Maybe")}
                          </Button>
                          <Button
                            size="sm"
                            variant={userEventStatus === 'declined' ? 'default' : 'outline'}
                            className={cn(
                              "gap-1 rounded-xl text-xs",
                              userEventStatus === 'declined' && "bg-red-500 hover:bg-red-600 text-white"
                            )}
                            onClick={() => handleEventAttendance('declined')}
                            disabled={isUpdatingRsvp}
                          >
                            <X className="w-3 h-3" />
                            {mt("Can't")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground text-center p-3 rounded-xl backdrop-blur-xl bg-white/5 border border-white/10">
                        {mt("Sign in to RSVP for this event")}
                      </p>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </div>
      </div>

      {/* Loading Overlay — shown only while the MAP itself is not ready.
          It is NOT gated on the resources/events data queries: a stalled
          query used to hold the rendered map behind this blur indefinitely.
          The 8s hard cap above guarantees it can never sit forever. */}
      {!mapReady && !mapUnsupported && !loadingOverlayExpired && (
        <div className="absolute inset-0 bg-background/30 backdrop-blur-sm flex items-center justify-center z-30 pointer-events-none">
          <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      )}

      <AddResourceDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        emergencyMode={emergencyMode}
        onCreated={(coords) => {
          if (coords && map.current) {
            map.current.flyTo({
              center: [coords.lng, coords.lat],
              zoom: 15,
              speed: 1.4,
              essential: true,
            });
          }
          refetchResources();
        }}
      />
      
      {/* Live tracking status indicator (visible whenever a tracking session is active) */}
      {trackingSessionId && (
        <div className="absolute top-16 left-3 z-[65] sm:top-3 sm:left-16">
          <TrackingStatusIndicator
            sessionId={trackingSessionId}
            isTracking={isTracking}
            permissionState={permissionState}
            channelStatus={channelStatus}
            lastUpdateAt={lastUpdateAt}
            locationSource={locationSource}
            trackedUsers={trackedUsers}
            onRequestPermission={requestPermission}
            onOpenPanel={() => setShowTrackingDialog(true)}
          />
        </div>
      )}

      <TrackingSessionDialog
        open={showTrackingDialog}
        onOpenChange={setShowTrackingDialog}
        sessionId={trackingSessionId}
        onCreateSession={handleCreateSession}
        onJoinSession={handleJoinSession}
        onLeaveSession={handleLeaveSession}
        trackedUsers={trackedUsers}
        isTracking={isTracking}
        onStartTracking={startTracking}
        onStopTracking={stopTracking}
        userColor={userColor}
      />

      {/* Regus Workspace Detail Panel */}
      {selectedType === 'workplace' && (
        <HubsDetailPanel
          workspace={selectedWorkspace}
          onClose={() => setSelectedWorkspace(null)}
          onBook={(ws) => {
            setBookingWorkspace(ws);
            setShowBookingModal(true);
          }}
        />
      )}

      {/* Regus Booking Modal (no payment) */}
      <RegusBookingModal
        workspace={bookingWorkspace}
        open={showBookingModal}
        onOpenChange={setShowBookingModal}
      />

      {/* AIS Vessel Layer */}
      {ais.isEnabled && (
        <AISVesselLayer
          map={map.current}
          vessels={ais.vessels}
          mapReady={mapReady}
          onVesselClick={ais.setSelectedVessel}
        />
      )}

      {/* AIS Vessel Detail Card */}
      {ais.selectedVessel && (
        <AISVesselDetailCard
          vessel={ais.selectedVessel}
          trackHistory={ais.getTrackHistory(ais.selectedVessel.mmsi)}
          onClose={() => ais.setSelectedVessel(null)}
          map={map.current}
        />
      )}

      {/* Earth Intelligence Legend Widget */}
      {hasEarthAccess && (
        <EarthLegendWidget activeDatasets={earthDatasets.filter(d => d.enabled)} />
      )}

      {/* Earth Intelligence Viewport Toolbar */}
      <EarthViewportToolbar
        isTimelineVisible={hasEarthAccess && hasActiveTimeline}
        isPlaying={isPlaying}
        onTogglePlayback={togglePlayback}
        onStepFrame={stepFrame}
        currentFrameTime={currentFrameTime}
        frameCount={precipFrames.length}
        currentFrameIndex={currentFrameIndex}
        onFrameChange={setCurrentFrameIndex}
        isDatePickerVisible={hasEarthAccess && hasActiveDateLayer}
        selectedDate={selectedDate}
        selectedMonth={selectedMonth}
        onDateChange={setSelectedDate}
        onMonthChange={setSelectedMonth}
        selectedTime={selectedTime}
        onTimeChange={setSelectedTime}
        temporalMode={temporalMode}
        onTemporalModeChange={setTemporalMode}
        dayNightMode={dayNightMode}
        onDayNightModeChange={setDayNightMode}
        precipMode={precipMode}
        onPrecipModeChange={setPrecipMode}
        activeHasDayNight={activeHasDayNight}
        activeHasDaily={activeHasDaily}
        activeHasMonthly={activeHasMonthly}
        activeHasTimelineOption={activeHasTimelineOption}
        onJumpToLatest={jumpToLatest}
        onRefreshNow={refreshNow}
        isRefreshing={isRefreshing}
        noaaDataStatus={noaaDataStatus}
        noaaProbedAt={noaaProbedAt}
        activeNoaaDatasetName={activeNoaaDatasetName}
      />



      {/* Session Playback Panel */}
      {playbackSession && (
        <SessionPlaybackPanel
          session={playbackSession}
          onClose={() => setPlaybackSession(null)}
        />
      )}

      {/* CCTV Camera Popup */}
      {selectedCamera && !playbackSession && (
        <TrafficCameraPopup
          camera={selectedCamera}
          onClose={() => setSelectedCamera(null)}
        />
      )}
    </div>
  );
};