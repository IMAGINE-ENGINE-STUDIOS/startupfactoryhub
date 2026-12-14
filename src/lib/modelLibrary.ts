/**
 * Build Week — the 3D Model Library catalog (Step 5, cut down by founder
 * order 2026-12-14 08:50 ET: "delete the birds only the space and genius…
 * delete the rest").
 *
 * Data, not code: a hackathon reuses this library by reusing the portal;
 * a new model is a new entry here, never a rebuild. Every entry points at
 * a REAL file, verified 2026-12-14:
 *
 *   - "Genius" — the platform's own Genius agent models, shipped in this
 *     repo at public/models/plaza/. Served same-origin at /models/plaza/.
 *   - "Space" — NASA's own 3D Resources models, the same pack the
 *     platform's AR world uses (src/lib/ar-model-library.ts), hosted on
 *     NASA's GitHub.
 *
 * Every model has a HOME CITY (citySlug matches the hackathon_events
 * slug): the portal globe stands the model on its city, and the lobby
 * carousel tags each card with its home city.
 *
 * GLOBE SIZE NORMALIZATION (founder screenshot, 2026-12-14 09:02 ET —
 * the Astronaut rendered the size of a continent): the old globeScale
 * values were guesses, and the files' native sizes vary by ~75×, so the
 * on-globe sizes ranged from 77 km (ISS, a speck) to 6,684 km (the
 * Astronaut, half the Atlantic). Every file was therefore MEASURED —
 * the world-space bounding box of its POSITION accessors, walked
 * through the scene graph — and globeScale is now computed, not
 * guessed: scale = 300,000 m ÷ the model's largest native dimension,
 * so EVERY model stands ≈300 km across on the globe (city-pin scale).
 * Measured native sizes (X × Y × Z, native units) and results:
 *
 *   Genius Agent        0.638 × 1.000 × 0.478    scale 300000 → 300 km
 *   Genius Agent White  0.638 × 1.000 × 0.478    scale 300000 → 300 km
 *   Perseverance Rover  2.705 × 1.846 × 3.108    scale  96500 → 300 km
 *   Astronaut          68.909 × 74.263 × 27.601  scale   4040 → 300 km
 *   Space Shuttle      19.809 × 14.243 × 41.900  scale   7160 → 300 km
 *   Apollo Lunar Module 6.427 × 5.013 × 6.427    scale  46700 → 300 km
 *   James Webb         28.363 × 12.033 × 14.773  scale  10600 → 301 km
 *   ISS                25.614 × 15.963 × 15.374  scale  11700 → 300 km
 *
 * globeMaxScale (2× globeScale) caps Cesium's minimumPixelSize boost,
 * so zooming out can never balloon a model past ~2× its true size.
 * Ground models whose origin sits mid-body (Genius ×2, Astronaut) get
 * a globeOffset.height equal to the origin-to-base distance × scale,
 * so they stand ON the surface instead of sinking halfway into it;
 * the rover and the lander have their origin at their base already.
 *
 * No entry carries a USDZ (iosSrc): the repo contains no .usdz files, so
 * iPhone AR (Quick Look needs USDZ) is honestly unavailable for these
 * models — the viewer says so on iOS instead of failing silently. AR on
 * Android (Scene Viewer / WebXR) works from the GLB directly.
 */

export interface BWModelEntry {
  id: string;
  name: string;
  category: 'Genius' | 'Space';
  description: string;
  /** GLB (or glTF) URL — same-origin path or a public https URL. */
  src: string;
  /** USDZ for iOS Quick Look, when the model has one. None do yet. */
  iosSrc?: string;
  /** Human size of the model file, for the card ("light" vs "heavy"). */
  sizeLabel: string;
  /** Home city — the event slug this model is stationed in. */
  citySlug: string;
  /** Home city display name (matches CITY_COORDS keys in buildWeek.ts). */
  city: string;
  /**
   * Measured native size of the GLB (X × Y × Z in native units):
   * the world-space bounding box of its POSITION accessors, walked
   * through the scene graph. Recorded so globeScale is auditable —
   * see the normalization table in the file header.
   */
  nativeSize: [number, number, number];
  /**
   * Globe placement tuning (ParticipantGlobe): globeScale multiplies
   * the model's native size and is computed from nativeSize so the
   * model's largest dimension lands at ≈300 km on the globe;
   * globeMaxScale (2× globeScale) caps Cesium's minimumPixelSize
   * boost so the model can never balloon when zoomed out.
   */
  globeScale: number;
  globeMaxScale: number;
  /**
   * Offset from the city center on the globe, in degrees (+ altitude in
   * meters), so models sharing a city stand side by side, not stacked.
   */
  globeOffset: { dLat: number; dLon: number; height: number };
}

const NASA =
  'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models';

const CF = 'holiday-build-central-florida-2026';
const NY = 'holiday-build-new-york-2026';
const LONDON = 'holiday-build-london-2026';
const SANTIAGO = 'holiday-build-santiago-2026';
const TOKYO = 'holiday-build-tokyo-2026';

export const BW_MODEL_LIBRARY: BWModelEntry[] = [
  // ------------------------------------------------------------- Genius
  {
    id: 'genius-agent',
    name: 'Genius Agent',
    category: 'Genius',
    description:
      'Genius — the Startup Factory Hub agent — as a full 3D character. The platform’s own mascot model, standing watch over Central Florida.',
    src: '/models/plaza/GeniusAgent.glb',
    sizeLabel: '15 MB',
    citySlug: CF,
    city: 'Central Florida',
    nativeSize: [0.6381, 0.9997, 0.4781],
    globeScale: 300000,
    globeMaxScale: 600000,
    // Origin is mid-body (base at −0.4995 native): height lifts the
    // base onto the surface (0.4995 × 300000 ≈ 149850).
    globeOffset: { dLat: 1.15, dLon: -1.5, height: 149850 },
  },
  {
    id: 'genius-agent-white',
    name: 'Genius Agent — White',
    category: 'Genius',
    description:
      'The Genius agent in its white finish, straight from the Imagine Studio plaza. Central Florida’s second sentinel.',
    src: '/models/plaza/GeniusAgentWhite.glb',
    sizeLabel: '15 MB',
    citySlug: CF,
    city: 'Central Florida',
    nativeSize: [0.6381, 0.9997, 0.4781],
    globeScale: 300000,
    globeMaxScale: 600000,
    // Same geometry as Genius Agent: origin mid-body, base lifted on.
    globeOffset: { dLat: 1.15, dLon: 1.5, height: 149850 },
  },

  // -------------------------------------------------------------- Space
  {
    id: 'perseverance-rover',
    name: 'Perseverance Rover',
    category: 'Space',
    description:
      'NASA’s Mars 2020 Perseverance rover, full detail — parked in Central Florida, a short drive from the Space Coast.',
    src: `${NASA}/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`,
    sizeLabel: '5 MB',
    citySlug: CF,
    city: 'Central Florida',
    nativeSize: [2.7046, 1.8455, 3.1083],
    globeScale: 96500,
    globeMaxScale: 193000,
    // Origin already at the base (min Y ≈ 0): stands on the surface.
    globeOffset: { dLat: -1.25, dLon: -1.5, height: 0 },
  },
  {
    id: 'nasa-astronaut',
    name: 'Astronaut',
    category: 'Space',
    description:
      'A NASA spacesuit, from NASA’s own 3D Resources — the Artemis pack the platform’s AR world uses. On duty in Central Florida.',
    src: `${NASA}/Astronaut/Astronaut.glb`,
    sizeLabel: '0.7 MB',
    citySlug: CF,
    city: 'Central Florida',
    nativeSize: [68.9093, 74.2627, 27.6012],
    globeScale: 4040,
    globeMaxScale: 8080,
    // Origin is mid-body (base at −37.13 native): height lifts the
    // base onto the surface (37.1314 × 4040 ≈ 150010). At the old
    // guessed scale of 90000 this model spanned 6,684 km — the
    // continent-sized astronaut in the founder's 09:02 screenshot.
    globeOffset: { dLat: -1.25, dLon: 1.5, height: 150010 },
  },
  {
    id: 'space-shuttle',
    name: 'Space Shuttle',
    category: 'Space',
    description:
      'The Space Shuttle orbiter, from NASA’s 3D Resources — holding over New York.',
    src: `${NASA}/Space%20Shuttle%20(A)/Space%20Shuttle%20(A).glb`,
    sizeLabel: '1 MB',
    citySlug: NY,
    city: 'New York',
    nativeSize: [19.8094, 14.243, 41.9004],
    globeScale: 7160,
    globeMaxScale: 14320,
    globeOffset: { dLat: 0, dLon: 0, height: 120000 },
  },
  {
    id: 'apollo-lunar-module',
    name: 'Apollo Lunar Module',
    category: 'Space',
    description:
      'The Apollo lunar lander, from NASA’s 3D Resources — touched down in London.',
    src: `${NASA}/Apollo%20Lunar%20Module/Apollo%20Lunar%20Module.glb`,
    sizeLabel: '0.7 MB',
    citySlug: LONDON,
    city: 'London',
    nativeSize: [6.4274, 5.0128, 6.4267],
    globeScale: 46700,
    globeMaxScale: 93400,
    // Origin ≈ at the base (min Y = +0.10 native ≈ 5 km at scale —
    // invisible at globe scale): stands on the surface.
    globeOffset: { dLat: 0, dLon: 0, height: 0 },
  },
  {
    id: 'james-webb',
    name: 'James Webb Telescope',
    category: 'Space',
    description:
      'The James Webb Space Telescope with its gold mirror array, from NASA’s 3D Resources — scanning the sky over Santiago.',
    src: `${NASA}/James%20Webb%20Space%20Telescope%20(A)/James%20Webb%20Space%20Telescope%20(A).glb`,
    sizeLabel: '4.5 MB',
    citySlug: SANTIAGO,
    city: 'Santiago',
    nativeSize: [28.3627, 12.0329, 14.7734],
    globeScale: 10600,
    globeMaxScale: 21200,
    globeOffset: { dLat: 0, dLon: 0, height: 120000 },
  },
  {
    id: 'iss',
    name: 'ISS',
    category: 'Space',
    description:
      'The International Space Station in miniature — in orbit over Tokyo.',
    src: `${NASA}/International%20Space%20Station%20(ISS)%20(A)/International%20Space%20Station%20(ISS)%20(A).glb`,
    sizeLabel: '0.04 MB',
    citySlug: TOKYO,
    city: 'Tokyo',
    nativeSize: [25.6142, 15.9625, 15.3736],
    globeScale: 11700,
    globeMaxScale: 23400,
    globeOffset: { dLat: 0, dLon: 0, height: 150000 },
  },
];

/** Models stationed in one city, by event slug. */
export function bwModelsForCity(citySlug: string): BWModelEntry[] {
  return BW_MODEL_LIBRARY.filter((m) => m.citySlug === citySlug);
}
