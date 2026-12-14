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
 * set — the base layer is OpenStreetMap imagery darkened to the portal's
 * navy, on a plain ellipsoid with atmosphere glow. A city point is dim
 * until builders join, then it lights up teal and pulses, sized by how
 * many builders are in. Points are CITY centers from the event records —
 * never anyone's exact location.
 *
 * Cesium loads from the CDN only when this component mounts (the home page
 * mounts it when the section nears the viewport), so the portal stays
 * fast. If the engine fails to load, the section falls back to a plain
 * city list — never a blank box.
 */
export default function ParticipantGlobe({ points }: { points: GlobePoint[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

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

  // Build the viewer once the engine is ready.
  useEffect(() => {
    if (!loaded || !containerRef.current || viewerRef.current) return;
    const Cesium = (window as any).Cesium;
    if (!Cesium) return;

    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let viewer: any;
    try {
      viewer = new Cesium.Viewer(containerRef.current, {
        // Token-free base layer: OSM tiles, darkened below.
        imageryProvider: new Cesium.OpenStreetMapImageryProvider({
          url: 'https://tile.openstreetmap.org/',
        }),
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

    // Dark navy styling: dim + desaturate the tiles, deep-space background.
    const layer = viewer.imageryLayers.get(0);
    if (layer) {
      layer.brightness = 0.42;
      layer.contrast = 1.15;
      layer.saturation = 0.25;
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

    points.forEach((p) => {
      const active = p.count > 0;
      const size = active ? 10 + Math.min(14, p.count * 1.5) : 7;
      viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat),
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
        },
        label: {
          text: active ? `${p.city} · ${p.count}` : p.city,
          font: "12px 'JetBrains Mono', monospace",
          fillColor: active
            ? Cesium.Color.fromCssColorString('#99f6e4')
            : Cesium.Color.fromCssColorString('#5b7a76'),
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -22),
          scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1, 2.5e7, 0.6),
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
      try {
        viewer.destroy();
      } catch {
        /* already gone */
      }
      viewerRef.current = null;
    };
    // Points are baked in at mount; the home remounts via key when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (failed) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center">
        <Globe2 className="h-8 w-8 text-teal-300" />
        <p className="text-sm text-muted-foreground break-words">
          The 3D globe could not load here — the cities and their builders
          are listed on the cards above.
        </p>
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
    </div>
  );
}
