import type { Customer } from '../sim/customers';
import { dishInfo, isSecretDish, knowsDish, type DishId } from '../sim/dishes';
import type { GameState } from '../sim/state';
import type { ZombieSprite } from './pose';
import { ZOMBIE_ENTRIES, type ZombieEntry } from './zombieEntries';

/** A zombie as the scrapbook shows it. One that has not been in keeps its words to itself there. */
export interface Guest extends Pick<ZombieEntry, 'id' | 'name' | 'about'> {
  /** How often it has come in; 0 is not met yet. */
  times: number;
  /** Met, and its pages not looked at yet. */
  isNew: boolean;
  /** Its favorite. `pictured` is false for a secret dish, which has no picture. */
  dish: { id: DishId; name: string; known: boolean; pictured: boolean };
}

type Visitor = Pick<Customer, 'id' | 'kind' | 'doorMs'>;

/**
 * Who has been in the diner, and how often. The sim doesn't know the ordinary zombies' looks and
 * nothing here changes play, so it is kept by the game layer. It is not saved: it starts empty each
 * time the game loads.
 */
export class GuestBook<V extends Visitor = Customer> {
  private readonly times = new Map<ZombieSprite, number>();
  private readonly unseen = new Set<ZombieSprite>();
  /** Those counted who are still about; null until the diner was first looked at. */
  private counted: Set<number> | null = null;

  constructor(private readonly lookOf: (visitor: V) => ZombieSprite) {}

  /**
   * Counts each zombie once, when it steps through the door; served or not makes no difference.
   * Returns the zombies met for the first time, but not those already inside when the game loaded.
   */
  update(visitors: readonly V[]): ZombieEntry[] {
    const loading = this.counted === null;
    const counted = (this.counted ??= new Set());
    const met: ZombieSprite[] = [];
    for (const visitor of visitors) {
      if (visitor.doorMs <= 0 || counted.has(visitor.id)) continue;
      counted.add(visitor.id);
      const look = this.lookOf(visitor);
      if (this.meet(look)) met.push(look);
    }
    if (counted.size > visitors.length)
      for (const id of counted) if (!visitors.some((v) => v.id === id)) counted.delete(id);
    return loading ? [] : ZOMBIE_ENTRIES.filter(({ id }) => met.includes(id));
  }

  /** Dev mode: everyone who has not been in yet comes in once. */
  meetEveryone(): void {
    for (const { id } of ZOMBIE_ENTRIES) if (!this.times.has(id)) this.meet(id);
  }

  /** Counts one visit; whether it was the first. */
  private meet(look: ZombieSprite): boolean {
    const before = this.times.get(look) ?? 0;
    this.times.set(look, before + 1);
    if (before === 0) this.unseen.add(look);
    return before === 0;
  }

  /** The player has looked at its pages. */
  lookAt(look: ZombieSprite): void {
    this.unseen.delete(look);
  }

  get hasNew(): boolean {
    return this.unseen.size > 0;
  }

  /** Every zombie, in the order of its number. */
  guests(state: Pick<GameState, 'knownRecipes' | 'discoveredDishes'>): Guest[] {
    return ZOMBIE_ENTRIES.map(({ id, name, about, favorite }) => ({
      id,
      name,
      about,
      times: this.times.get(id) ?? 0,
      isNew: this.unseen.has(id),
      dish: {
        id: favorite,
        name: dishInfo(favorite).name,
        known: knowsDish(state, favorite),
        pictured: !isSecretDish(favorite),
      },
    }));
  }
}
