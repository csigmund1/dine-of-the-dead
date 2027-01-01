import { dishInfo } from '../../../sim/dishes';
import { formatCoins } from '../../format';
import { type Quest, type QuestKind, type Telling } from '../../../sim/quests';

/** What the quest board says: the notices, and the grave keeper who puts them up. */

export const QUEST_GIVER = 'Digby Graves';

/** What an ordinary quest is for, by what it asks; its number picks one. */
const TITLES: Record<QuestKind, readonly string[]> = {
  dish: ['A quick wake', "Mrs. Moss's third funeral", 'Last orders', "The gravediggers' lunch"],
  zombies: ['The whole cemetery', 'A crowded plot', 'Open casket, open bar'],
  specials: ['A guest list of oddities', 'The far corner', 'Odd fellows'],
  favorites: ['Last requests', 'As the will says', 'Just how they liked it'],
  bubbles: ['Cheer up the mourners', 'A few last words'],
  frenzies: ['A lively procession', 'Wake the neighbors'],
};

interface Chapter {
  title: string;
  before: readonly string[];
  after: readonly string[];
}

/** The story. Digby is alive; those he buries hardly stay dead. */
const STORY: readonly Chapter[] = [
  {
    title: 'The first wake',
    before: [
      'I keep the graves. Third generation, and at this rate the last.',
      'Thirty burials this month, and thirty walkouts. Nobody stays down any more.',
      'But they do stay for food. So I sell wakes now. You cook, I bring guests.',
    ],
    after: [
      'Forty burgers, and not a dry plate in the house.',
      'The widow wept. Then she asked for the menu. We may be on to something.',
    ],
  },
  {
    title: 'Second helpings',
    before: [
      'Word is getting round down there. They are booking their own wakes now.',
      'Old Mr. Pym has had two already. He says the first was only a rehearsal.',
    ],
    after: [
      'Mr. Pym wants a third. I told him people will start to talk.',
      'My father would have laughed. Come to think of it, I could invite him.',
    ],
  },
  {
    title: 'The family reunion',
    before: [
      'A whole family this time. Four generations of Graveses. Mine, I am afraid.',
      'They are all particular eaters. Give each one what it likes best.',
    ],
    after: [
      'They came, and not one of them under the ground. Father had seconds.',
      'One chair stayed empty. Only one grave of mine has never opened, you know.',
      'Another time.',
    ],
  },
  {
    title: 'The rival',
    before: [
      'A crematorium has opened over the hill. Their slogan is: our guests stay put.',
      'I have lost six bookings since Monday. Make some noise. Let them hear us.',
    ],
    after: [
      'They heard it over the hill. Half their guests walked out to join in.',
      'The owner came last. He wants to know if you cater.',
    ],
  },
  {
    title: 'The quiet grave',
    before: [
      'You asked about the grave that never opened. You did not? I heard you think it.',
      'My grandfather. He taught me the trade. Everyone else got up. Not him.',
      'Fill the place with odd company. He always liked odd company.',
    ],
    after: [
      'I left the gate open all night. I thought I heard him cough.',
      'It was the hedge. But I had not hoped in years. That is something.',
    ],
  },
  {
    title: 'The last wake',
    before: [
      'One more wake. His. He never had a proper one, we were too busy digging.',
      'He was a plain man. Brain Burgers, then. And leave the door open.',
    ],
    after: [
      'It was the smell that did it. He sat up and asked who was cooking.',
      'Grandfather is up. First thing he did was complain about my hedges.',
      'Keep us a table by the window, would you? He tips badly.',
    ],
  },
];

/** What he says to pass the time. */
const IDLE = [
  'Take your time. My clients have plenty.',
  'You are the first person I have met all week with a pulse.',
  'Business was dead. Now even that got up and left.',
] as const;
const PAID = [
  'Lovely service. The deceased had seconds.',
  'Paid in full. That is more than most of them manage.',
] as const;
const SWAPPED = ['Too grim? I will find you another.', 'Quite right. They would not have tipped.'];

const pick = (list: readonly string[], n: number): string => list[n % list.length] ?? '';
/** `n` picks one. */
export const idleLine = (n: number): string => pick(IDLE, n);
export const paidLine = (n: number): string => pick(PAID, n);
export const swappedLine = (n: number): string => pick(SWAPPED, n);

export const questTitle = ({ id, goal, chapter }: Quest): string =>
  chapter === null ? pick(TITLES[goal.kind], id) : (STORY[chapter - 1]?.title ?? '');

const many = (n: number, one: string, more = `${one}s`): string =>
  n === 1 ? `a ${one}` : `${n} ${more}`;

/** What to do for it, as on the notice. */
export function questTask({ goal, need }: Pick<Quest, 'goal' | 'need'>): string {
  switch (goal.kind) {
    case 'dish':
      return `Serve ${need} ${dishInfo(goal.dish).name}`;
    case 'zombies':
      return `Serve ${many(need, 'zombie')}`;
    case 'specials':
      return `Feed ${many(need, 'special')}`;
    case 'favorites':
      return `Feed ${many(need, 'special')} ${need === 1 ? 'its' : 'their'} favorite`;
    case 'bubbles':
      return `Pop ${many(need, 'bubble')}`;
    case 'frenzies':
      return `Set off ${many(need, 'frenzy', 'frenzies')}`;
  }
}

/** What Digby has to say about a chapter, a note at a time. */
export const tellingLines = ({ chapter, part }: Telling): readonly string[] =>
  STORY[chapter - 1]?.[part] ?? [];

export const shortOfCoins = (price: number, coins: number): string =>
  `Another one costs ${formatCoins(price)} coins. You have ${formatCoins(coins)}. I can wait.`;
