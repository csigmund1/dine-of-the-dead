import { describe, expect, it, vi } from 'vitest';
import { setDepthIfChanged, setLookIfChanged, syncSprites } from './spriteSync';

const fakeSprite = () => ({ destroy: vi.fn(), value: 0 });

describe('syncSprites', () => {
  it('creates, updates and destroys sprites to match the entities', () => {
    const sprites = new Map<number, ReturnType<typeof fakeSprite>>();
    const create = vi.fn(fakeSprite);
    const update = (s: ReturnType<typeof fakeSprite>, e: { id: number; v: number }) => {
      s.value = e.v;
    };

    syncSprites(
      sprites,
      [
        { id: 1, v: 10 },
        { id: 2, v: 20 },
      ],
      create,
      update,
    );
    expect(create).toHaveBeenCalledTimes(2);
    expect(sprites.get(2)?.value).toBe(20);

    const two = sprites.get(2)!;
    syncSprites(sprites, [{ id: 1, v: 11 }], create, update);
    expect(create).toHaveBeenCalledTimes(2); // id 1 reused
    expect(sprites.get(1)?.value).toBe(11);
    expect(two.destroy).toHaveBeenCalled();
    expect(sprites.has(2)).toBe(false);
  });
});

describe('setDepthIfChanged', () => {
  it('calls setDepth (which re-sorts the display list) only for a new depth', () => {
    const sprite = { depth: 5, setDepth: vi.fn() };
    setDepthIfChanged(sprite, 5);
    expect(sprite.setDepth).not.toHaveBeenCalled();
    setDepthIfChanged(sprite, 6);
    expect(sprite.setDepth).toHaveBeenCalledWith(6);
  });
});

describe('setLookIfChanged', () => {
  const sprite = () => ({
    texture: { key: 'dishes' },
    frame: { name: 'a-0' },
    setTexture: vi.fn(),
  });

  it('swaps only when the texture or the frame differs', () => {
    const same = sprite();
    setLookIfChanged(same, { texture: 'dishes', frame: 'a-0' });
    expect(same.setTexture).not.toHaveBeenCalled();
    const otherFrame = sprite();
    setLookIfChanged(otherFrame, { texture: 'dishes', frame: 'b-0' });
    expect(otherFrame.setTexture).toHaveBeenCalledWith('dishes', 'b-0');
    const otherTexture = sprite();
    setLookIfChanged(otherTexture, { texture: 'bowl' });
    expect(otherTexture.setTexture).toHaveBeenCalledWith('bowl', undefined);
  });
});
