import type { BoredomComponent, SurvivorData } from '../core/types';
import { SCHEDULES } from './schedules';

export interface SurvivorDefinition {
  data: SurvivorData;
  greetings: string[];
  request: { item: 'wood' | 'cloth' | 'food'; amount: number; line: string; thanks: string };
  personalQuestions: {
    id: string;
    question: string;
    answer: string | { when: 'front_door_repaired' | 'drawing_desk_built'; fallback: string; improved: string };
    supportiveReply: string;
    unlockRespect?: number;
  }[];
}

const base = { health: 100, hunger: 85, energy: 90, morale: 70, memories: [], currentState: 'IDLE' as const, currentTaskId: null };
const boredom = (favoriteHobbies: BoredomComponent['favoriteHobbies'], dislikedHobbies: BoredomComponent['dislikedHobbies'], partnerId: string): BoredomComponent => ({
  boredom: 12,
  entertainment: 0,
  favoriteHobbies,
  dislikedHobbies,
  currentActivity: null,
  lastActivityTime: 1920,
  consecutiveWorkMinutes: 0,
  preferredSocialPartners: [partnerId],
  activityObjectId: null,
  activityProgressMinutes: 0,
  activityPartnerId: null,
  activityStarted: false,
  manualActivity: null,
  manualActivityTargetId: null,
  recentComment: 'It’s nice to have a quiet afternoon.',
  inactiveMinutes: 0,
  lastRequestDay: 0,
  lastCompletedHobby: null,
  recreationCooldownUntil: 0,
});

/** Positions are tile coordinates; the game converts them to pixels. */
export const SURVIVORS: SurvivorDefinition[] = [
  {
    data: {
      ...base, id: 'mike', name: 'Mike', respect: 15, affection: 10,
      personality: { traits: ['Practical', 'Independent', 'Competitive', 'Protective'], protective: 0.9, bravery: 0.8, curiosity: 0.2, stubbornness: 0.7, practicality: 0.9, intellectual: 0.1, creative: 0.25, competitiveness: 0.9 },
      boredom: boredom(['woodworking', 'games', 'exploration'], ['reading'], 'sarah'),
      skills: { construction: 4, combat: 3, farming: 2, research: 1 },
      skillProgress: { construction: 0, combat: 0, farming: 0, research: 0 },
      schedule: SCHEDULES.mike, position: { x: 23, y: 11 }, homeRoom: 'workshop', relationships: { sarah: 30 },
    },
    greetings: ['That front door is not going to fix itself.', 'Give me a hammer over a book any day.', 'I am not stubborn. I am correct slowly.'],
    request: { item: 'wood', amount: 3, line: 'Could you spare 3 wood? I want to build a shelf for the hall.', thanks: 'Look at that grain. Thanks, really.' },
    personalQuestions: [
      {
        id: 'before',
        question: 'What did you do before the Hollow?',
        answer: 'I fixed things for people. Doors, roofs, anything that kept the weather out. It felt good to leave something stronger than I found it.',
        supportiveReply: 'You have a way of making a place feel safer.',
      },
      {
        id: 'miss',
        question: 'What do you miss most?',
        answer: 'A loud old workshop. Every tool had a place, and you could hear the whole crew arguing over how to do a job right.',
        supportiveReply: 'I hope we can make this place feel like a crew again.',
      },
      {
        id: 'hope',
        question: 'What would you like us to build here?',
        answer: {
          when: 'front_door_repaired',
          fallback: 'A proper workshop first. Then a front door that does not rattle every time the wind changes its mind.',
          improved: 'That front door finally shuts without a rattle. Now I can think about building the proper workshop this place deserves.',
        },
        supportiveReply: 'That sounds like a solid plan. I’ll help where I can.',
      },
      {
        id: 'crew',
        question: 'What made you trust someone with your work?',
        answer: 'When they show up after the hard part starts. Anybody can promise to help; staying when the roof is coming down is different.',
        supportiveReply: 'I’ll keep showing up when it matters.',
        unlockRespect: 25,
      },
    ],
  },
  {
    data: {
      ...base, id: 'sarah', name: 'Sarah', respect: 35, affection: 20,
      personality: { traits: ['Curious', 'Intellectual', 'Creative', 'Bookish'], protective: 0.4, bravery: 0.35, curiosity: 1, stubbornness: 0.3, practicality: 0.3, intellectual: 1, creative: 0.9, competitiveness: 0.2 },
      boredom: boredom(['reading', 'drawing', 'gardening'], ['woodworking'], 'mike'),
      skills: { construction: 1, combat: 2, farming: 2, research: 5 },
      skillProgress: { construction: 0, combat: 0, farming: 0, research: 0 },
      schedule: SCHEDULES.sarah, position: { x: 15, y: 10 }, homeRoom: 'library', relationships: { mike: 30 },
    },
    greetings: ['Some of these pages are warm. Is that normal?', 'Five more minutes. I said that an hour ago.', 'The Hollow might not be angry. Maybe just lost.'],
    request: { item: 'cloth', amount: 1, line: 'Do you have a bit of cloth? This old binding is falling apart.', thanks: 'Perfect. The book thanks you too.' },
    personalQuestions: [
      {
        id: 'library',
        question: 'What have you found in the library?',
        answer: 'A field journal with pressed flowers between the pages. Someone kept adding notes in the margins, like they expected another reader to come along.',
        supportiveReply: 'It sounds like they wanted someone to find it. I’m glad you did.',
      },
      {
        id: 'study',
        question: 'What did you want to study?',
        answer: 'Old languages and the stories people leave behind. I like the thought that a forgotten note can still help someone understand what happened.',
        supportiveReply: 'The way you look for meaning in small things matters.',
      },
      {
        id: 'hollow',
        question: 'What do you hope to learn about the Hollow?',
        answer: 'Whether it is really angry, or just lost. The books mention a bell in the woods, but every account describes a different sound.',
        supportiveReply: 'You don’t have to solve it alone. We can look carefully together.',
      },
      {
        id: 'home',
        question: 'What would make this place feel like home?',
        answer: {
          when: 'drawing_desk_built',
          fallback: 'A little shelf for the books we keep finding, and someone to tell me what they think after reading them. A home is made from things we share.',
          improved: 'That new drawing desk gives us a place to make things as well as read. A home is made from the stories and ideas we share.',
        },
        supportiveReply: 'Let’s make room for both the books and the stories.',
        unlockRespect: 45,
      },
    ],
  },
];

export const OPENING_DIALOGUE: { speaker: string; text: string }[] = [
  { speaker: 'Mike', text: 'Well, it’s not much, but at least the roof is still attached.' },
  { speaker: 'Sarah', text: 'There’s a library upstairs. I wonder what’s in those books.' },
  { speaker: 'Mike', text: 'I’d wonder about fixing the front door first.' },
];
