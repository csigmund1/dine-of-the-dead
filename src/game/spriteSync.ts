/**
 * Keeps one display object per sim entity: creates objects for new entities, updates all of them,
 * and destroys objects whose entity is gone.
 */
export function syncSprites<E extends { id: number }, S extends { destroy(): void }>(
  sprites: Map<number, S>,
  entities: readonly E[],
  create: (entity: E) => S,
  update: (sprite: S, entity: E) => void,
): void {
  const seen = new Set<number>();
  for (const entity of entities) {
    seen.add(entity.id);
    let sprite = sprites.get(entity.id);
    if (!sprite) {
      sprite = create(entity);
      sprites.set(entity.id, sprite);
    }
    update(sprite, entity);
  }
  for (const [id, sprite] of sprites) {
    if (!seen.has(id)) {
      sprite.destroy();
      sprites.delete(id);
    }
  }
}
