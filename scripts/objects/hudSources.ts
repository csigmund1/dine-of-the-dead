import type { HudImage } from '../../src/game/artUrls.ts';

/** Where each HUD picture's approved art is, under art/final. */
export const HUD_SOURCES: Record<HudImage, string> = {
  brain: 'hud-shelf/brain.png',
  bell: 'hud-shelf/bell.png',
  bag: 'hud-shelf/bag.png',
  sign: 'hud-shelf/sign.png',
  'sign-on': 'hud-shelf/sign-on.png',
  coins: 'coin-stack/stack.png',
  'top-hat': 'quests/top-hat.png',
  'jar-shell': 'xp-jar/shell.png',
  'jar-eye': 'xp-jar/eye.png',
  'jar-bone': 'xp-jar/bone.png',
};
