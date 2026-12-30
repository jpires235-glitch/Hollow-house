/** Tuning for the dark. Distances are in tiles, times in seconds. */
export const DARK = {
  day: { speed: 68, damage: 11, sight: 5.5 },
  night: { speed: 98, damage: 16, sight: 7.5 },
  attackCooldown: 1.4,
  ghostHealth: 36,
};
export const HAND_TORCH = { seconds: 30, radius: 3.2 };

/** Where ghosts haunt. `night` ones only come out after dusk. */
export const HAUNTS: {
  x: number;
  y: number;
  night?: boolean;
  pressure?: { region: 'hardware_store' | 'abandoned_library' | 'old_chapel'; stage: 1 | 2 };
}[] = [
  // Yard
  { x: 4, y: 18 }, { x: 13, y: 18, night: true }, { x: 29, y: 17, night: true }, { x: 2, y: 17, night: true },
  // Long trail between the isolated house and the hardware store.
  { x: 8, y: 27 }, { x: 24, y: 23 }, { x: 28, y: 31 }, { x: 33, y: 34 }, { x: 40, y: 41 }, { x: 28, y: 40, night: true },
  { x: 24, y: 26, night: true }, { x: 31, y: 29, night: true },
  { x: 18, y: 34 }, { x: 30, y: 34 }, { x: 32, y: 43, night: true },
  // Hardware store clearing and its approach.
  { x: 35, y: 31 }, { x: 41, y: 33 }, { x: 43, y: 38, night: true },
  // Haunted crossroads and the remote library approach.
  { x: 28, y: 47 }, { x: 42, y: 49 }, { x: 50, y: 49 }, { x: 55, y: 48 }, { x: 55, y: 52, night: true },
  { x: 46, y: 49, night: true }, { x: 54, y: 46, night: true },
  { x: 53, y: 44 }, { x: 54, y: 53, night: true },
  // Library shelves and book-search areas.
  { x: 58, y: 42 }, { x: 65, y: 42 }, { x: 66, y: 47 }, { x: 57, y: 53 },
  { x: 62, y: 45 }, { x: 59, y: 49 }, { x: 64, y: 53 },
  { x: 66, y: 52, night: true }, { x: 61, y: 55, night: true },
  // Southern branch to the chapel.
  { x: 28, y: 55 }, { x: 28, y: 61 }, { x: 35, y: 63 }, { x: 21, y: 63, night: true },
  { x: 28, y: 69, night: true }, { x: 37, y: 63, night: true },
  { x: 24, y: 57 }, { x: 33, y: 57 }, { x: 35, y: 67, night: true },
  // Ruin pressure points awaken only after an exposed visit has lasted.
  { x: 36, y: 33, pressure: { region: 'hardware_store', stage: 1 } },
  { x: 41, y: 37, pressure: { region: 'hardware_store', stage: 2 } },
  { x: 25, y: 62, pressure: { region: 'old_chapel', stage: 1 } },
  { x: 32, y: 65, pressure: { region: 'old_chapel', stage: 2 } },
  { x: 58, y: 46, pressure: { region: 'abandoned_library', stage: 1 } },
  { x: 64, y: 49, pressure: { region: 'abandoned_library', stage: 1 } },
  { x: 60, y: 52, pressure: { region: 'abandoned_library', stage: 2 } },
  { x: 65, y: 53, pressure: { region: 'abandoned_library', stage: 2 } },
];

/** Seconds in an exposed ruin before warning, then before its next wave. */
export const RUIN_PRESSURE = [
  { warning: 40, arrival: 55 },
  { warning: 100, arrival: 115 },
] as const;
