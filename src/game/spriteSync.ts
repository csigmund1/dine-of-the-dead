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

/** Sets depth only when it changed: setDepth re-sorts the whole display list even when it didn't. */
export function setDepthIfChanged(
  sprite: { depth: number; setDepth(depth: number): unknown },
  depth: number,
): void {
  if (sprite.depth !== depth) sprite.setDepth(depth);
}

/** Swaps a sprite's texture only when it differs (setTexture also resets the frame and size). */
export function setTextureIfChanged(
  sprite: { texture: { key: string }; setTexture(key: string): unknown },
  texture: string,
): void {
  if (sprite.texture.key !== texture) sprite.setTexture(texture);
}

/** Swaps a sprite's atlas frame only when it differs (setFrame also resets size and origin). */
export function setFrameIfChanged(
  sprite: { frame: { name: string }; setFrame(frame: string): unknown },
  frame: string,
): void {
  if (sprite.frame.name !== frame) sprite.setFrame(frame);
}
