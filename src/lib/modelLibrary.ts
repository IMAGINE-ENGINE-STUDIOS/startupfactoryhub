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
   * Globe placement tuning (ParticipantGlobe): native GLB sizes vary
   * wildly, so the globe scales by these instead of trusting the file.
   * globeScale multiplies the model's native size; the entity also gets
   * a minimumPixelSize so it always reads as a marker on its city.
   */
  globeScale: number;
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
    globeScale: 90000,
    globeOffset: { dLat: 1.15, dLon: -1.5, height: 0 },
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
    globeScale: 90000,
    globeOffset: { dLat: 1.15, dLon: 1.5, height: 0 },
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
    globeScale: 120000,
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
    globeScale: 90000,
    globeOffset: { dLat: -1.25, dLon: 1.5, height: 0 },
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
    globeScale: 6000,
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
    globeScale: 30000,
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
    globeScale: 30000,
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
    globeScale: 3000,
    globeOffset: { dLat: 0, dLon: 0, height: 150000 },
  },
];

/** Models stationed in one city, by event slug. */
export function bwModelsForCity(citySlug: string): BWModelEntry[] {
  return BW_MODEL_LIBRARY.filter((m) => m.citySlug === citySlug);
}
