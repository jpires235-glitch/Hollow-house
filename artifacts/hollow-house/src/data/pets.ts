/** Stage 9 design data. Pets are not in the game yet. */
export interface PetDefinition { species: 'dog' | 'cat' | 'rabbit'; perks: string[]; favoriteRoom: string }
export const PET_DEFINITIONS: PetDefinition[] = [
  { species: 'dog', perks: ['warns about ghosts', 'joins expeditions', 'finds supplies'], favoriteRoom: 'entrance' },
  { species: 'cat', perks: ['finds hidden objects', 'explores small spaces', 'company'], favoriteRoom: 'library' },
  { species: 'rabbit', perks: ['fertilizer', 'garden visits'], favoriteRoom: 'kitchen' },
];
