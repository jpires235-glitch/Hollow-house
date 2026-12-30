/** Static, non-interactive scenery inside the three existing ruined sites. */
export type DressingStyle =
  | 'libraryShelf'
  | 'readingTable'
  | 'readerChair'
  | 'bookCrate'
  | 'wallLamp'
  | 'stockRack'
  | 'pegboard'
  | 'workbench'
  | 'sawhorse'
  | 'lumberRack'
  | 'toolCabinet'
  | 'chapelShelf'
  | 'candleStand'
  | 'pew'
  | 'stainedGlass'
  | 'kneeler'
  | 'caretakerDesk'
  | 'bellRope'
  | 'fallenBooks'
  | 'brokenShelf'
  | 'readingBench'
  | 'stool'
  | 'toolBoard'
  | 'workCrate'
  | 'brokenPew'
  | 'wallWear';

export interface RuinDressing {
  site: 'abandoned_library' | 'hardware_store' | 'old_chapel';
  x: number;
  y: number;
  w: number;
  h: number;
  style: DressingStyle;
}

/**
 * Props are baked into the ground art. They have no object, collision, loot,
 * or interaction state, and their footprints avoid every existing ruin object.
 */
export const RUIN_DRESSING: RuinDressing[] = [
  // Library: shelving, a shared reading table, and small personal remnants.
  { site: 'abandoned_library', x: 59, y: 42, w: 2, h: 1, style: 'libraryShelf' },
  { site: 'abandoned_library', x: 60, y: 44, w: 2, h: 1, style: 'readingTable' },
  { site: 'abandoned_library', x: 64, y: 44, w: 1, h: 1, style: 'readerChair' },
  { site: 'abandoned_library', x: 66, y: 43, w: 1, h: 1, style: 'wallLamp' },
  { site: 'abandoned_library', x: 57, y: 52, w: 1, h: 1, style: 'bookCrate' },
  { site: 'abandoned_library', x: 63, y: 52, w: 2, h: 1, style: 'libraryShelf' },
  { site: 'abandoned_library', x: 57, y: 46, w: 1, h: 1, style: 'fallenBooks' },
  { site: 'abandoned_library', x: 60, y: 46, w: 2, h: 1, style: 'readingBench' },
  { site: 'abandoned_library', x: 66, y: 45, w: 1, h: 1, style: 'brokenShelf' },
  { site: 'abandoned_library', x: 65, y: 46, w: 1, h: 1, style: 'wallWear' },
  { site: 'abandoned_library', x: 63, y: 49, w: 1, h: 1, style: 'stool' },
  { site: 'abandoned_library', x: 66, y: 53, w: 1, h: 1, style: 'wallWear' },

  // Hardware store: work surfaces, tool storage, and neatly stacked stock.
  { site: 'hardware_store', x: 36, y: 30, w: 2, h: 1, style: 'stockRack' },
  { site: 'hardware_store', x: 38, y: 32, w: 2, h: 1, style: 'pegboard' },
  { site: 'hardware_store', x: 35, y: 34, w: 2, h: 1, style: 'workbench' },
  { site: 'hardware_store', x: 39, y: 34, w: 2, h: 1, style: 'sawhorse' },
  { site: 'hardware_store', x: 35, y: 38, w: 2, h: 1, style: 'lumberRack' },
  { site: 'hardware_store', x: 40, y: 38, w: 2, h: 1, style: 'toolCabinet' },
  { site: 'hardware_store', x: 35, y: 32, w: 1, h: 1, style: 'wallWear' },
  { site: 'hardware_store', x: 40, y: 33, w: 1, h: 1, style: 'toolBoard' },
  { site: 'hardware_store', x: 36, y: 35, w: 1, h: 1, style: 'workCrate' },
  { site: 'hardware_store', x: 41, y: 35, w: 1, h: 1, style: 'brokenShelf' },
  { site: 'hardware_store', x: 35, y: 37, w: 1, h: 1, style: 'stool' },
  { site: 'hardware_store', x: 41, y: 36, w: 1, h: 1, style: 'wallWear' },

  // Chapel: simple pews and caretaker details frame, but leave clear, the aisle.
  { site: 'old_chapel', x: 24, y: 59, w: 2, h: 1, style: 'chapelShelf' },
  { site: 'old_chapel', x: 32, y: 59, w: 1, h: 1, style: 'candleStand' },
  { site: 'old_chapel', x: 24, y: 61, w: 2, h: 1, style: 'pew' },
  { site: 'old_chapel', x: 31, y: 61, w: 2, h: 1, style: 'stainedGlass' },
  { site: 'old_chapel', x: 24, y: 65, w: 2, h: 1, style: 'kneeler' },
  { site: 'old_chapel', x: 30, y: 65, w: 2, h: 1, style: 'pew' },
  { site: 'old_chapel', x: 32, y: 66, w: 1, h: 1, style: 'caretakerDesk' },
  { site: 'old_chapel', x: 33, y: 60, w: 1, h: 1, style: 'bellRope' },
  { site: 'old_chapel', x: 29, y: 59, w: 1, h: 1, style: 'fallenBooks' },
  { site: 'old_chapel', x: 26, y: 62, w: 2, h: 1, style: 'brokenPew' },
  { site: 'old_chapel', x: 24, y: 67, w: 1, h: 1, style: 'workCrate' },
  { site: 'old_chapel', x: 33, y: 59, w: 1, h: 1, style: 'wallWear' },
  { site: 'old_chapel', x: 27, y: 67, w: 1, h: 1, style: 'wallWear' },
];
