import type { QuestGoal } from '../../../sim/quests';
import { dishImageUrl, QUEST_IMAGES, questImageUrl, type QuestImage } from '../../artUrls';
import type { ZombieSprite } from '../../pose';
import { loadPicture, loadPictures, picture, trimmed, type Art } from '../canvasArt';
import { loadFrames } from '../spritePictures';

/** Who stands for a quest that is not about a dish. */
const WHO = {
  zombies: 'zombie',
  specials: 'zombie-clown',
  favorites: 'zombie-farmer',
  bubbles: 'zombie-blonde',
  frenzies: 'zombie-dj',
} as const satisfies Record<Exclude<QuestGoal['kind'], 'dish'>, ZombieSprite>;
type Who = (typeof WHO)[keyof typeof WHO];
/** The rows of a standing zombie that are its head and shoulders. */
const HEAD_ROWS = 23;

const doubled = (art: Art): Art =>
  picture(2 * art.width, 2 * art.height, (context) =>
    context.drawImage(art, 0, 0, 2 * art.width, 2 * art.height),
  );

/** The pictures on the board. A dish's is loaded when a quest first asks for it. */
export class QuestPictures {
  digby: Record<QuestImage, Art> | null = null;
  /** Goes up with each picture that comes in, so the board knows to draw again. */
  loaded = 0;
  private readonly heads = new Map<Who, Art>();
  private readonly dishes = new Map<string, { small: Art; large: Art } | null>();

  async load(): Promise<void> {
    const head = async (who: Who): Promise<void> => {
      const whole = (await loadFrames(who, [who], () => 'idle-se-0'))[who];
      const top = picture(whole.width, HEAD_ROWS, (context) => context.drawImage(whole, 0, 0));
      this.heads.set(who, trimmed(top));
      this.loaded++;
    };
    const [digby] = await Promise.all([
      loadPictures(QUEST_IMAGES, questImageUrl),
      ...Object.values(WHO).map(head),
    ]);
    this.digby = digby;
  }

  /** The picture on a notice, or null until it has come in. */
  of(goal: QuestGoal, isLarge: boolean): Art | null {
    if (goal.kind !== 'dish') return this.heads.get(WHO[goal.kind]) ?? null;
    const dish = this.dishes.get(goal.dish);
    if (dish === undefined) void this.loadDish(goal.dish);
    return (isLarge ? dish?.large : dish?.small) ?? null;
  }

  private async loadDish(id: string): Promise<void> {
    this.dishes.set(id, null); // on its way
    const small = trimmed(await loadPicture(dishImageUrl(id)));
    this.dishes.set(id, { small, large: doubled(small) });
    this.loaded++;
  }
}
