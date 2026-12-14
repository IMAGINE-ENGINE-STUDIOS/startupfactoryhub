/**
 * Build Week — the 3D Model Library catalog (Step 5).
 *
 * Data, not code: a hackathon reuses this library by reusing the portal;
 * a new starter model is a new entry here, never a rebuild. Every entry
 * points at a REAL file, verified 2026-12-14:
 *
 *   - "SFH Plaza" — the platform's own model set, shipped in this repo at
 *     public/models/plaza/ (the Imagine Studio plaza models, incl. the
 *     Genius agent mascot). Served same-origin at /models/plaza/<file>.
 *   - "Artemis & NASA" — NASA's own 3D Resources models, the same pack
 *     the platform's AR world uses (src/lib/ar-model-library.ts), hosted
 *     on NASA's GitHub. Gateway Station is deliberately NOT listed: at
 *     ~66 MB it would hang a phone; the rest are all under 5 MB.
 *   - "Workshop" — Khronos glTF sample models (the platform's AR library
 *     uses the same source), all publicly hosted sample assets.
 *
 * No entry carries a USDZ (iosSrc): the repo contains no .usdz files, so
 * iPhone AR (Quick Look needs USDZ) is honestly unavailable for these
 * models — the viewer says so on iOS instead of failing silently. AR on
 * Android (Scene Viewer / WebXR) works from the GLB directly.
 */

export interface BWModelEntry {
  id: string;
  name: string;
  category: 'SFH Plaza' | 'Artemis & NASA' | 'Workshop';
  description: string;
  /** GLB (or glTF) URL — same-origin path or a public https URL. */
  src: string;
  /** USDZ for iOS Quick Look, when the model has one. None do yet. */
  iosSrc?: string;
  /** Human size of the model file, for the card ("light" vs "heavy"). */
  sizeLabel: string;
}

const NASA =
  'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models';
const KHRONOS =
  'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0';

export const BW_MODEL_LIBRARY: BWModelEntry[] = [
  // ---------------------------------------------------------- SFH Plaza
  {
    id: 'genius-agent',
    name: 'Genius Agent',
    category: 'SFH Plaza',
    description:
      'Genius — the Startup Factory Hub agent — as a full 3D character. The platform’s own mascot model.',
    src: '/models/plaza/GeniusAgent.glb',
    sizeLabel: '15 MB',
  },
  {
    id: 'genius-agent-white',
    name: 'Genius Agent — White',
    category: 'SFH Plaza',
    description: 'The Genius agent in its white finish, straight from the Imagine Studio plaza.',
    src: '/models/plaza/GeniusAgentWhite.glb',
    sizeLabel: '15 MB',
  },
  {
    id: 'robot-expressive',
    name: 'Robot Expressive',
    category: 'SFH Plaza',
    description: 'An animated little robot with a full set of expressions and moves.',
    src: '/models/plaza/RobotExpressive.glb',
    sizeLabel: '0.5 MB',
  },
  {
    id: 'soldier',
    name: 'Soldier',
    category: 'SFH Plaza',
    description: 'A rigged soldier character, ready to walk, run and idle.',
    src: '/models/plaza/Soldier.glb',
    sizeLabel: '2 MB',
  },
  {
    id: 'x-bot',
    name: 'X Bot',
    category: 'SFH Plaza',
    description: 'A sleek humanoid bot character from the plaza set.',
    src: '/models/plaza/Xbot.glb',
    sizeLabel: '3 MB',
  },
  {
    id: 'cesium-man',
    name: 'Cesium Man',
    category: 'SFH Plaza',
    description: 'The classic walking character — the original glTF sample figure.',
    src: '/models/plaza/CesiumMan.glb',
    sizeLabel: '0.4 MB',
  },
  {
    id: 'rigged-figure',
    name: 'Rigged Figure',
    category: 'SFH Plaza',
    description: 'A minimal rigged human figure — the lightest character in the library.',
    src: '/models/plaza/RiggedFigure.glb',
    sizeLabel: '0.05 MB',
  },
  {
    id: 'horse',
    name: 'Horse',
    category: 'SFH Plaza',
    description: 'A galloping horse, animated.',
    src: '/models/plaza/Horse.glb',
    sizeLabel: '0.2 MB',
  },
  {
    id: 'fox',
    name: 'Fox',
    category: 'SFH Plaza',
    description: 'The Khronos fox — the most famous sample model in glTF, with its survey animations.',
    src: '/models/plaza/Fox.glb',
    sizeLabel: '0.2 MB',
  },
  {
    id: 'flamingo',
    name: 'Flamingo',
    category: 'SFH Plaza',
    description: 'A flamingo in flight, looping over the plaza.',
    src: '/models/plaza/Flamingo.glb',
    sizeLabel: '0.1 MB',
  },
  {
    id: 'parrot',
    name: 'Parrot',
    category: 'SFH Plaza',
    description: 'A parrot in flight, animated.',
    src: '/models/plaza/Parrot.glb',
    sizeLabel: '0.1 MB',
  },
  {
    id: 'stork',
    name: 'Stork',
    category: 'SFH Plaza',
    description: 'A stork in flight, animated.',
    src: '/models/plaza/Stork.glb',
    sizeLabel: '0.1 MB',
  },

  // ----------------------------------------------------- Artemis & NASA
  {
    id: 'nasa-astronaut',
    name: 'NASA Astronaut',
    category: 'Artemis & NASA',
    description: 'A NASA spacesuit, from NASA’s own 3D Resources — the Artemis pack the platform’s AR world uses.',
    src: `${NASA}/Astronaut/Astronaut.glb`,
    sizeLabel: '0.7 MB',
  },
  {
    id: 'apollo-lunar-module',
    name: 'Apollo Lunar Module',
    category: 'Artemis & NASA',
    description: 'The Apollo lunar lander, from NASA’s 3D Resources.',
    src: `${NASA}/Apollo%20Lunar%20Module/Apollo%20Lunar%20Module.glb`,
    sizeLabel: '0.7 MB',
  },
  {
    id: 'perseverance-rover',
    name: 'Perseverance Rover',
    category: 'Artemis & NASA',
    description: 'NASA’s Mars 2020 Perseverance rover, full detail.',
    src: `${NASA}/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`,
    sizeLabel: '5 MB',
  },
  {
    id: 'james-webb',
    name: 'James Webb Telescope',
    category: 'Artemis & NASA',
    description: 'The James Webb Space Telescope with its gold mirror array, from NASA’s 3D Resources.',
    src: `${NASA}/James%20Webb%20Space%20Telescope%20(A)/James%20Webb%20Space%20Telescope%20(A).glb`,
    sizeLabel: '4.5 MB',
  },
  {
    id: 'space-shuttle',
    name: 'Space Shuttle',
    category: 'Artemis & NASA',
    description: 'The Space Shuttle orbiter, from NASA’s 3D Resources.',
    src: `${NASA}/Space%20Shuttle%20(A)/Space%20Shuttle%20(A).glb`,
    sizeLabel: '1 MB',
  },
  {
    id: 'iss',
    name: 'International Space Station',
    category: 'Artemis & NASA',
    description: 'The ISS in miniature — the lightest model in the library.',
    src: `${NASA}/International%20Space%20Station%20(ISS)%20(A)/International%20Space%20Station%20(ISS)%20(A).glb`,
    sizeLabel: '0.04 MB',
  },

  // ------------------------------------------------------------ Workshop
  {
    id: 'duck',
    name: 'Rubber Duck',
    category: 'Workshop',
    description: 'The original glTF test duck — the “hello world” of 3D models.',
    src: `${KHRONOS}/Duck/glTF-Binary/Duck.glb`,
    sizeLabel: '0.1 MB',
  },
  {
    id: 'boom-box',
    name: 'Boom Box',
    category: 'Workshop',
    description: 'A retro boom box, one of the Khronos sample models.',
    src: `${KHRONOS}/BoomBox/glTF-Binary/BoomBox.glb`,
    sizeLabel: '10 MB',
  },
  {
    id: 'damaged-helmet',
    name: 'Sci-Fi Helmet',
    category: 'Workshop',
    description: 'The famous battle-worn sci-fi helmet — the glTF showcase model for materials.',
    src: `${KHRONOS}/DamagedHelmet/glTF-Binary/DamagedHelmet.glb`,
    sizeLabel: '3.6 MB',
  },
  {
    id: 'flight-helmet',
    name: 'Flight Helmet',
    category: 'Workshop',
    description: 'A pilot’s flight helmet, Khronos sample model.',
    src: `${KHRONOS}/FlightHelmet/glTF/FlightHelmet.gltf`,
    sizeLabel: 'small',
  },
  {
    id: 'avocado',
    name: 'Avocado',
    category: 'Workshop',
    description: 'Half an avocado, rendered in loving detail. A Khronos sample classic.',
    src: `${KHRONOS}/Avocado/glTF-Binary/Avocado.glb`,
    sizeLabel: '8 MB',
  },
  {
    id: 'lantern',
    name: 'Lantern',
    category: 'Workshop',
    description: 'An old oil lantern — the Khronos sample for lights and glass.',
    src: `${KHRONOS}/Lantern/glTF-Binary/Lantern.glb`,
    sizeLabel: '9 MB',
  },
];

export const BW_MODEL_CATEGORIES: Array<BWModelEntry['category']> = [
  'SFH Plaza',
  'Artemis & NASA',
  'Workshop',
];
