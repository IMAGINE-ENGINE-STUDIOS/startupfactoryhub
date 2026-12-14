import { useEffect, useRef, useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';
import { BW_MODEL_LIBRARY } from '@/lib/modelLibrary';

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
 * Live participant globe (CesiumJS), ZERO CESIUM ION by design (founder
 * ruling 2026-12-14 08:54 ET): there is no ion token and none will be
 * created — the access token is forced empty, terrain is pinned to an
 * explicit EllipsoidTerrainProvider, the geocoder and base-layer picker
 * are off, and the ONLY imagery is Esri World Imagery (satellite) served
 * as plain XYZ tiles — a token-free tile source with open CORS that
 * works from production origins; a dark teal grade keeps the photo
 * globe inside the portal's look. No code path in this component can
 * call api.cesium.com or fetch an ion asset.
 *
 * BUGS FIXED (founder live looks, 2026-12-14):
 *
 * 1. NO CONTINENTS. Cesium 1.119's Viewer SILENTLY IGNORES the old
 *    `imageryProvider` constructor option: in the 1.119 build that option
 *    only forces the widget's baseLayer to `false` and is never added as
 *    a layer, so the globe rendered with ZERO imagery layers — a bare
 *    blue ball with the entity points/labels floating on it. The imagery
 *    now goes in through the option 1.119 actually honours: `baseLayer`
 *    as an ImageryLayer, which the Viewer adds to the scene's imagery
 *    layers.
 *
 * 1b. WATERMARKED TILES (09:02 ET screenshot). The first tile source,
 *    CARTO's free basemaps CDN, turned out to serve tiles STAMPED
 *    "API KEY REQUIRED — carto.com/basemaps/apikey" across the whole
 *    globe (proven from the tile bytes themselves: the z2 tile is that
 *    watermark and nothing else — the earlier HEAD check passed only
 *    because a watermark tile is still a 200 PNG). The imagery is now
 *    Esri World Imagery, verified tile by tile before wiring: real
 *    satellite JPEGs (the z2 tile is a true photo of the Atlantic),
 *    Content-Type image/jpeg, Access-Control-Allow-Origin: *. NOTE the
 *    Esri path order: /tile/{z}/{y}/{x} — y before x.
 *
 * 2. TINY CANVAS. Cesium measures its container ONCE at construction and
 *    only re-measures on window resize. This component is lazy-mounted by
 *    an IntersectionObserver (and remounted when counts change), so the
 *    viewer could be constructed against a transient small size and then
 *    never corrected — no code ever called resize(). The frame is now a
 *    fixed tall height (420px phone / 560–600px desktop), viewer.resize()
 *    is called explicitly after mount, and a ResizeObserver on the
 *    container keeps the canvas filling the frame on any layout change.
 *    The camera also starts much closer, so the globe fills the frame.
 *
 * Imagery health is still watched honestly: tile errors are counted and a
 * watchdog checks that tiles actually finished loading. If the imagery
 * never paints, the section swaps to a plain city list — never a bare
 * blue sphere pretending to be a map.
 *
 * City labels (and points) fade out as their city rotates onto the far
 * side of the globe: visibility is computed per frame from the angle
 * between the camera and the city, so nothing clips at the limb.
 *
 * THE FLEET STANDS ON ITS CITIES (founder order 2026-12-14 08:50 ET):
 * every model in the cut-down library (src/lib/modelLibrary.ts) is also
 * added as a real Cesium 3D model entity at its home city's coordinates —
 * Genius ×2, the rover and the astronaut in Central Florida, the shuttle
 * over New York, the Apollo lander in London, Webb over Santiago, the
 * ISS over Tokyo. Scale and offsets are data on each catalog entry.
 * Sizes are NORMALIZED BY MEASUREMENT (09:02 ET screenshot — the
 * Astronaut covered half the Atlantic): every GLB was measured and
 * each globeScale computed so the model's largest dimension lands at
 * ≈300 km (city-pin scale); minimumPixelSize 28 keeps it readable
 * from the default camera and globeMaxScale (2× scale) caps that
 * pixel boost so zooming out can never balloon a model again — the
 * audit table lives in modelLibrary.ts. A model file that fails to
 * load simply never renders — Cesium logs it and carries on — and
 * the city point and label still show.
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
    const container = containerRef.current;

    // ZERO CESIUM ION (founder ruling 2026-12-14 08:54 ET — the globe
    // showed Cesium demanding an API key): there is no ion token and
    // none will be created, so this component must make ZERO ion
    // requests. The audit, point by point:
    //   - The access token is forced EMPTY before the viewer exists, so
    //     nothing can authenticate to ion even by accident.
    //   - Terrain is an explicit EllipsoidTerrainProvider (below) —
    //     never createWorldTerrain / CesiumTerrainProvider.fromIonAssetId,
    //     which is what recent Cesium Viewers reach for by default and
    //     what triggered the "API key required" demand.
    //   - The ONLY imagery layer is the Esri World Imagery
    //     UrlTemplateImageryProvider layer (below) — no
    //     IonImageryProvider, no default ion base layer in any picker.
    //   - geocoder and baseLayerPicker stay OFF, so no IonGeocodeProvider
    //     is ever constructed and no ion imagery list is ever fetched.
    //   - The glTF fleet entities load from their own URLs (same-origin
    //     files and NASA's GitHub) — glTF needs no ion.
    // Nothing in this file references api.cesium.com or any ion asset.
    try {
      Cesium.Ion.defaultAccessToken = '';
    } catch {
      /* Ion object frozen/absent — there is then nothing to call ion with */
    }

    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    // Token-free XYZ tiles: Esri World Imagery (satellite). Verified
    // tile by tile 2026-12-14 before wiring: /tile/2/1/1 → 14,180-byte
    // JPEG, a real satellite photo of the Atlantic; /tile/2/2/2 and
    // /tile/4/5/6 likewise real imagery; Access-Control-Allow-Origin: *.
    // (CARTO's free CDN, the previous source, now stamps its tiles
    // "API KEY REQUIRED" — proven from the tile bytes, see file header.)
    // MIND THE ORDER: Esri's path is /tile/{z}/{y}/{x} — y before x.
    // UrlTemplateImageryProvider replaces each tag by name, so writing
    // the tags in Esri's order is all it takes.
    const provider = new Cesium.UrlTemplateImageryProvider({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      maximumLevel: 18,
      credit: 'Esri, Maxar, Earthstar Geographics, and the GIS User Community',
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
      viewer = new Cesium.Viewer(container, {
        // Cesium 1.119: the imagery MUST arrive as baseLayer (an
        // ImageryLayer). The legacy `imageryProvider` option is silently
        // ignored by this build and leaves a bare blue sphere.
        baseLayer: new Cesium.ImageryLayer(provider, {}),
        // Zero-ion: pin the terrain to the plain ellipsoid EXPLICITLY.
        // Left unset, this Cesium build's Viewer reaches for Cesium
        // World Terrain on ion — and demands an API key we do not have
        // and will not create (founder ruling 2026-12-14 08:54 ET).
        terrainProvider: new Cesium.EllipsoidTerrainProvider(),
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

    // Phone performance: never render above 2x pixel ratio.
    try {
      viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
    } catch {
      /* older engines ignore it */
    }

    // SIZE: Cesium measured the container at construction; force a correct
    // measure now that layout has settled, and keep forcing it whenever
    // the container's box changes (panel resize, orientation, fonts).
    const forceResize = () => {
      try {
        if (!viewer.isDestroyed()) viewer.resize();
      } catch {
        /* viewer going away */
      }
    };
    const raf = window.requestAnimationFrame(forceResize);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(forceResize);
      resizeObserver.observe(container);
    }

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
    }, 20000);

    // Dark teal grade over the satellite imagery: Esri World Imagery is
    // full-colour photography, so it is pulled down and desaturated
    // until the globe sits inside the portal's dark look and the teal
    // city points stay the brightest thing on it.
    const layer = viewer.imageryLayers.get(0);
    if (layer) {
      layer.brightness = 0.8;
      layer.contrast = 1.1;
      layer.saturation = 0.5;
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
      const size = active ? 14 + Math.min(16, p.count * 1.6) : 9;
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
                  Math.sin(Date.now() / 420) * 2.6,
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
          font: "600 15px 'JetBrains Mono', monospace",
          fillColor: new Cesium.CallbackProperty(
            () => labelFill.withAlpha(facing(position)),
            false,
          ),
          outlineColor: new Cesium.CallbackProperty(
            () => Cesium.Color.BLACK.withAlpha(facing(position)),
            false,
          ),
          outlineWidth: 4,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -30),
          scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1, 2.5e7, 0.6),
          show: new Cesium.CallbackProperty(() => facing(position) > 0.02, false),
        },
      });
    });

    // The fleet: one 3D model entity per library model, standing on its
    // home city. Models sharing a city are fanned out by their catalog
    // offsets so they stand side by side instead of stacking.
    BW_MODEL_LIBRARY.forEach((m) => {
      const home = points.find((p) => p.city === m.city);
      if (!home) return;
      const position = Cesium.Cartesian3.fromDegrees(
        home.lon + m.globeOffset.dLon,
        home.lat + m.globeOffset.dLat,
        m.globeOffset.height,
      );
      viewer.entities.add({
        position,
        model: {
          uri: m.src,
          scale: m.globeScale,
          // globeScale is computed from the measured file (≈300 km
          // across — see modelLibrary.ts). This floor keeps the model
          // readable from the default camera, and globeMaxScale (2×)
          // caps the floor's boost: in Cesium 1.119 the computed scale
          // is min(maximumScale, boosted scale), so a model can never
          // balloon past ~600 km however far the camera pulls back.
          minimumPixelSize: 28,
          maximumScale: m.globeMaxScale,
          runAnimations: true,
        },
        label: {
          text: m.name,
          font: "600 11px 'JetBrains Mono', monospace",
          fillColor: new Cesium.CallbackProperty(
            () =>
              Cesium.Color.fromCssColorString('#a5f3fc').withAlpha(
                facing(position),
              ),
            false,
          ),
          outlineColor: new Cesium.CallbackProperty(
            () => Cesium.Color.BLACK.withAlpha(facing(position)),
            false,
          ),
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, 30),
          scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1, 2.5e7, 0.5),
          show: new Cesium.CallbackProperty(() => facing(position) > 0.02, false),
        },
      });
    });

    // Close enough that the globe fills most of the frame height, centered
    // on the Atlantic so the Americas and Europe/Africa cities share it.
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(-35, 24, 1.45e7),
    });
    forceResize();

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
      window.cancelAnimationFrame(raf);
      window.clearTimeout(watchdog);
      try {
        resizeObserver?.disconnect();
      } catch {
        /* already gone */
      }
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
      <div className="flex h-[420px] sm:h-[560px] lg:h-[600px] flex-col items-center justify-center gap-3 p-6 text-center">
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
    <div className="relative h-[420px] sm:h-[560px] lg:h-[600px] w-full">
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
        </div>
      )}
      <div
        ref={containerRef}
        className="absolute inset-0 [&_.cesium-viewer-bottom]:hidden [&_.cesium-widget]:h-full [&_.cesium-widget]:w-full [&_canvas]:h-full [&_canvas]:w-full"
        aria-label="3D globe of Build Week participant cities"
      />
      {/* Liquid Glass sheen over the globe: a specular top edge and a soft
          light falloff, so the sphere reads as sitting behind glass. */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-white/[0.10] via-transparent to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_60px_rgba(45,212,191,0.06)]" />
    </div>
  );
}
