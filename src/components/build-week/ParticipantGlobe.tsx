import { useEffect, useRef, useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';

export interface GlobePoint {
  city: string;
  lat: number;
  lon: number;
  /** Joined builders in this city. 0 = the city is on the map, dim. */
  count: number;
}

const CESIUM_CDN =
  'https://cesium.com/downloads/cesiumjs/releases/1.119/Build/Cesium';

/**
 * Live participant globe (CesiumJS), token-free by design: no ion token is
 * set. The base layer is CARTO's dark basemap (built from OpenStreetMap
 * data) served as plain XYZ tiles — a reliable token-free tile source that
 * works from production origins, already dark so the portal's teal grade
 * sits lightly on top.
 *
 * Imagery health is watched honestly: tile errors are counted and a
 * watchdog checks that tiles actually finished loading. If the imagery
 * never paints, the section swaps to a plain city list — never a bare
 * blue sphere pretending to be a map.
 *
 * City labels (and points) fade out as their city rotates onto the far
 * side of the globe: visibility is computed per frame from the angle
 * between the camera and the city, so nothing clips at the limb.
 *
 * Cesium loads from the CDN only when this component mounts (the home page
 * mounts it when the section nears the viewport), so the portal stays
 * fast. Points are CITY centers from the event records — never anyone's
 * exact location.
 */
export default function ParticipantGlobe({ points }: { points: GlobePoint[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const deadRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [imageryDead, setImageryDead] = useState(false);

  // Load the Cesium engine (same CDN pattern as CesiumISSTracker).
  useEffect(() => {
    if ((window as any).Cesium) {
      setLoaded(true);
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${CESIUM_CDN}/Widgets/widgets.css`;
    document.head.appendChild(link);
    const script = document.createElement('script');
    script.src = `${CESIUM_CDN}/Cesium.js`;
    script.async = true;
    script.onload = () => setLoaded(true);
    script.onerror = () => setFailed(true);
    document.head.appendChild(script);
    return () => {
      link.remove();
      // The script tag stays: removing it would not unload the engine and
      // other Cesium surfaces on the platform share it.
    };
  }, []);

  // If the imagery is declared dead, tear the viewer down — the section
  // renders the honest city-list fallback instead of an empty sphere.
  useEffect(() => {
    if (!imageryDead) return;
    deadRef.current = true;
    try {
      viewerRef.current?.destroy();
    } catch {
      /* already gone */
    }
    viewerRef.current = null;
  }, [imageryDead]);

  // Build the viewer once the engine is ready.
  useEffect(() => {
    if (!loaded || !containerRef.current || viewerRef.current || deadRef.current)
      return;
    const Cesium = (window as any).Cesium;
    if (!Cesium) return;

    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    // Token-free XYZ tiles (CARTO dark basemap over OSM data).
    const provider = new Cesium.UrlTemplateImageryProvider({
      url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      subdomains: ['a', 'b', 'c', 'd'],
      maximumLevel: 19,
      credit: '© OpenStreetMap contributors © CARTO',
    });

    // Imagery health: count tile errors; a watchdog (below) checks the
    // tiles genuinely finished at least one full load.
    let tileErrors = 0;
    let tilesHealthy = false;
    provider.errorEvent.addEventListener(() => {
      tileErrors += 1;
      if (tileErrors >= 8 && !tilesHealthy) setImageryDead(true);
    });

    let viewer: any;
    try {
      viewer = new Cesium.Viewer(containerRef.current, {
        imageryProvider: provider,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        infoBox: false,
        navigationHelpButton: false,
        selectionIndicator: false,
        timeline: false,
        animation: false,
        fullscreenButton: false,
        sceneModePicker: false,
        creditContainer: document.createElement('div'),
      });
    } catch {
      setFailed(true);
      return;
    }
    viewerRef.current = viewer;

    // Tiles count as healthy once a non-empty queue has fully drained.
    let sawQueue = false;
    const removeProgressListener =
      viewer.scene.globe.tileLoadProgressEvent.addEventListener(
        (queued: number) => {
          if (queued > 0) sawQueue = true;
          if (queued === 0 && sawQueue) tilesHealthy = true;
        },
      );
    const watchdog = window.setTimeout(() => {
      if (!tilesHealthy) setImageryDead(true);
    }, 15000);

    // Dark teal grade over the (already dark) basemap.
    const layer = viewer.imageryLayers.get(0);
    if (layer) {
      layer.brightness = 0.9;
      layer.contrast = 1.12;
      layer.saturation = 0.35;
    }
    viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#020814');
    if (viewer.scene.skyAtmosphere) {
      viewer.scene.skyAtmosphere.hueShift = 0.55;
      viewer.scene.skyAtmosphere.saturationShift = 0.25;
      viewer.scene.skyAtmosphere.brightnessShift = 0.12;
    }
    viewer.scene.globe.enableLighting = false;
    viewer.scene.globe.baseColor =
      Cesium.Color.fromCssColorString('#04101f');

    const teal = Cesium.Color.fromCssColorString('#2dd4bf');
    const dim = Cesium.Color.fromCssColorString('#155e56');

    // Per-frame facing factor for a city: 1 = squarely facing the camera,
    // 0 = at/past the visible limb. The limb sits at dot = R / |camera|
    // (tangent geometry); labels fade across a band above it so they are
    // gone before they can clip at the edge.
    const scratchCam = new Cesium.Cartesian3();
    const scratchCity = new Cesium.Cartesian3();
    const facing = (position: any): number => {
      const camPos = viewer.camera.positionWC;
      const camLen = Cesium.Cartesian3.magnitude(camPos);
      if (!camLen) return 1;
      Cesium.Cartesian3.normalize(camPos, scratchCam);
      Cesium.Cartesian3.normalize(position, scratchCity);
      const dot = Cesium.Cartesian3.dot(scratchCam, scratchCity);
      const limb = 6378137 / camLen;
      return Math.min(1, Math.max(0, (dot - limb) / 0.22));
    };

    points.forEach((p) => {
      const active = p.count > 0;
      const size = active ? 10 + Math.min(14, p.count * 1.5) : 7;
      const position = Cesium.Cartesian3.fromDegrees(p.lon, p.lat);
      const labelFill = active
        ? Cesium.Color.fromCssColorString('#99f6e4')
        : Cesium.Color.fromCssColorString('#5b7a76');
      viewer.entities.add({
        position,
        point: {
          pixelSize: active
            ? new Cesium.CallbackProperty(
                () =>
                  size +
                  Math.sin(Date.now() / 420) * 2.2,
                false,
              )
            : size,
          color: active ? teal : dim,
          outlineColor: Cesium.Color.WHITE.withAlpha(active ? 0.85 : 0.25),
          outlineWidth: active ? 2 : 1,
          scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1.15, 2.5e7, 0.75),
          show: new Cesium.CallbackProperty(() => facing(position) > 0.02, false),
        },
        label: {
          text: active ? `${p.city} · ${p.count}` : p.city,
          font: "12px 'JetBrains Mono', monospace",
          fillColor: new Cesium.CallbackProperty(
            () => labelFill.withAlpha(facing(position)),
            false,
          ),
          outlineColor: new Cesium.CallbackProperty(
            () => Cesium.Color.BLACK.withAlpha(facing(position)),
            false,
          ),
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -22),
          scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1, 2.5e7, 0.6),
          show: new Cesium.CallbackProperty(() => facing(position) > 0.02, false),
        },
      });
    });

    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(10, 22, 2.1e7),
    });

    // Slow cinematic rotation; stops for reduced motion and on first touch.
    let rotating = !reduced;
    const stop = () => {
      rotating = false;
    };
    viewer.screenSpaceEventHandler.setInputAction(
      stop,
      Cesium.ScreenSpaceEventType.LEFT_DOWN,
    );
    viewer.clock.onTick.addEventListener(() => {
      if (rotating) viewer.camera.rotate(Cesium.Cartesian3.UNIT_Z, 0.00045);
    });

    return () => {
      window.clearTimeout(watchdog);
      try {
        removeProgressListener();
      } catch {
        /* listener already gone */
      }
      try {
        viewer.destroy();
      } catch {
        /* already gone */
      }
      if (viewerRef.current === viewer) viewerRef.current = null;
    };
    // Points are baked in at mount; the home remounts via key when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (failed || imageryDead) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center">
        <Globe2 className="h-8 w-8 text-teal-300" />
        <p className="text-sm text-muted-foreground break-words">
          The 3D globe could not load its map here — the cities and their
          builders are:
        </p>
        <ul className="space-y-1 text-sm">
          {points.map((p) => (
            <li key={p.city} className="text-cyan-100/90">
              {p.city}
              <span className="text-muted-foreground">
                {' '}
                — {p.count} {p.count === 1 ? 'builder' : 'builders'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="relative min-h-[280px] sm:min-h-[360px]">
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
        </div>
      )}
      <div
        ref={containerRef}
        className="absolute inset-0 [&_.cesium-viewer-bottom]:hidden"
        aria-label="3D globe of Build Week participant cities"
      />
      {/* Liquid Glass sheen over the globe: a specular top edge and a soft
          light falloff, so the sphere reads as sitting behind glass. */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-white/[0.10] via-transparent to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_60px_rgba(45,212,191,0.06)]" />
    </div>
  );
}
