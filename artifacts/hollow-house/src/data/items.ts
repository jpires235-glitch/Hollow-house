export interface ItemDefinition { id: string; name: string; description: string; color: string }
export const ITEMS: Record<string, ItemDefinition> = {
  wood: { id: 'wood', name: 'Wood', description: 'Repairs, bracing and building.', color: '#9b6a3c' },
  stone: { id: 'stone', name: 'Stone', description: 'Sturdy building material.', color: '#8d9199' },
  food: { id: 'food', name: 'Food', description: 'Restores hunger. Use it to eat.', color: '#d9694a' },
  cloth: { id: 'cloth', name: 'Cloth', description: 'For bandages and mending.', color: '#e8dcc0' },
  bat: { id: 'bat', name: 'Wooden bat', description: 'Your trusty weapon.', color: '#c89456' },
  bandage: { id: 'bandage', name: 'Bandage', description: 'Use to restore 35 health.', color: '#f2efe6' },
  stew: { id: 'stew', name: 'Hearty stew', description: 'Feeds everyone and lifts spirits.', color: '#b5652f' },
  porridge: { id: 'porridge', name: 'Pantry porridge', description: 'A warm meal that eases hunger and lifts household morale.', color: '#d6a85d' },
  preserved_food: { id: 'preserved_food', name: 'Preserved provisions', description: 'Food dried over a slow smoke for later meals.', color: '#b17b4b' },
  crystal: { id: 'crystal', name: 'Magic crystal', description: 'Found in the old chapel. Wakes torches.', color: '#b48cf0' },
  handtorch: { id: 'handtorch', name: 'Hand torch', description: 'Ghosts keep back from it for 30 seconds.', color: '#f7a13a' },
  essence: { id: 'essence', name: 'Ghost essence', description: 'A faint, friendly shimmer.', color: '#9fe3e0' },
  seeds: { id: 'seeds', name: 'Seeds', description: 'Plant them in a garden plot and water each day.', color: '#91a750' },
  log: { id: 'log', name: 'Logs', description: 'Raw timber from a felled tree.', color: '#8e5a36' },
  branch: { id: 'branch', name: 'Branches', description: 'Useful for kindling and simple projects.', color: '#b07d50' },
  plank: { id: 'plank', name: 'Lumber planks', description: 'Processed timber for construction.', color: '#c38a50' },
  iron_scrap: { id: 'iron_scrap', name: 'Metal scraps', description: 'Scavenged metal for tool upgrades.', color: '#9ca6a8' },
  axe_basic: { id: 'axe_basic', name: 'Basic axe', description: 'A reliable tool for clearing smaller trees.', color: '#9b6a3c' },
  axe_iron: { id: 'axe_iron', name: 'Iron axe', description: 'Cuts tougher trees more efficiently.', color: '#73818b' },
};
export const STARTING_ITEMS: Record<string, number> = { wood: 15, stone: 8, food: 5, cloth: 2, seeds: 4, axe_basic: 1, bat: 1, handtorch: 2 };

/** What it takes to relight an ancient torch. */
export const TORCH_COST: Record<string, number> = { wood: 6, stone: 4, crystal: 3, essence: 2 };
export const TORCH_SOURCES: Record<string, string> = {
  wood: 'yard or forest', stone: 'yard or hardware store', crystal: 'old chapel, far south', essence: 'defeat ghosts, roaming or at the door',
};

export interface Recipe {
  id: string;
  name: string;
  cost: Record<string, number>;
  output: string;
  amount: number;
  station: 'workbench' | 'stove' | 'smokehouse';
  unlock?: string;
  /** Positive work units make this a survivor job instead of instant crafting. */
  work?: number;
}
export const RECIPES: Recipe[] = [
  { id: 'handtorch', name: 'Hand torch', cost: { wood: 1, cloth: 1 }, output: 'handtorch', amount: 1, station: 'workbench' },
  { id: 'bandage', name: 'Bandage', cost: { cloth: 1 }, output: 'bandage', amount: 1, station: 'workbench' },
  { id: 'meal', name: 'Simple meal', cost: { food: 1, wood: 1 }, output: 'food', amount: 2, station: 'stove' },
  { id: 'stew', name: 'Hearty stew', cost: { food: 3, wood: 1 }, output: 'stew', amount: 1, station: 'stove', unlock: 'recipe_hearty_stew', work: 120 },
  { id: 'barricade', name: 'Door barricade (+40 bracing)', cost: { wood: 4, stone: 2 }, output: 'barricade', amount: 1, station: 'workbench', unlock: 'recipe_barricade' },
  { id: 'iron_axe', name: 'Iron axe', cost: { wood: 2, plank: 2, iron_scrap: 3 }, output: 'axe_iron', amount: 1, station: 'workbench', unlock: 'iron_axe' },
  { id: 'field_rations', name: 'Field rations', cost: { food: 2, wood: 1 }, output: 'food', amount: 4, station: 'stove', unlock: 'recipe_field_rations' },
  { id: 'stout_bandage', name: 'Stout bandages', cost: { cloth: 2 }, output: 'bandage', amount: 2, station: 'workbench', unlock: 'recipe_stout_bandage' },
  { id: 'preserve_food', name: 'Preserve provisions', cost: { food: 2, branch: 1 }, output: 'preserved_food', amount: 2, station: 'smokehouse', unlock: 'recipe_preserving', work: 120 },
  { id: 'pantry_porridge', name: 'Pantry porridge', cost: { preserved_food: 1, food: 1 }, output: 'porridge', amount: 1, station: 'stove', unlock: 'recipe_pantry_meals', work: 100 },
];
