import type { SkillType } from '../core/types';

export type BookCategory = 'Lore' | 'Skill' | 'Recipe' | 'Magic';
export interface BookData {
  id: string;
  title: string;
  category: BookCategory;
  /** Game minutes of work at research skill 0. */
  researchDuration: number;
  unlockIds: string[];
  /** Household skill capabilities granted when this book is studied. */
  skillUnlocks?: SkillType[];
  description: string;
  requiresDiscovery?: boolean;
}
export const BOOKS: BookData[] = [
  { id: 'caretaker_journal', title: 'The Caretaker’s Journal', category: 'Lore', researchDuration: 150, unlockIds: ['hollow_lore', 'recipe_hearty_stew'],
    description: 'Notes on the Hollow: they drift toward lit homes, dislike a stout door, and fade when firmly bonked.' },
  { id: 'home_repair_manual', title: 'Home Repair Manual', category: 'Skill', researchDuration: 210, unlockIds: ['better_barricades', 'efficient_repairs', 'recipe_barricade'], skillUnlocks: ['construction'],
    description: 'A practical repair method that improves construction work, strengthens door bracing, and teaches a barricade recipe.' },
  { id: 'ancient_torch_guide', title: 'Guide to the Ancient Torches', category: 'Magic', researchDuration: 360, unlockIds: ['torch_restoration'],
    description: 'How the old torches were lit. Restoring one will need wood, stone, crystals and ghost essence.' },
  { id: 'library_archivist_notes', title: 'The Archivist’s Notes', category: 'Lore', researchDuration: 180, unlockIds: [], requiresDiscovery: true,
    description: 'The library became a shelter after its doors were forced. Readers marked safe corners and shared their last provisions.' },
  { id: 'practical_carpentry', title: 'The Practical Carpenter', category: 'Skill', researchDuration: 240,
    unlockIds: ['homestead_carpentry', 'build_sawmill', 'build_woodshed', 'iron_axe'], skillUnlocks: ['construction'], requiresDiscovery: true,
    description: 'A field guide that improves construction work and explains milling logs, building a woodshed, and upgrading a hand axe.' },
  { id: 'field_farming_guide', title: 'Field Notes for a Small Garden', category: 'Skill', researchDuration: 210,
    unlockIds: [], skillUnlocks: ['farming'], requiresDiscovery: true,
    description: 'Simple observations that improve farming work and help a household make the most of each garden visit.' },
  { id: 'pantry_recipe_book', title: 'The Shared Pantry Notebook', category: 'Recipe', researchDuration: 240,
    unlockIds: ['recipe_hearty_stew', 'recipe_field_rations', 'recipe_stout_bandage', 'recipe_preserving', 'recipe_pantry_meals'], requiresDiscovery: true,
    description: 'A household collection of dependable meals, food-preserving advice, and ways to prepare bandages from spare cloth.' },
];
