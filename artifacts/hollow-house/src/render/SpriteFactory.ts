import type { Animation, Facing } from '../core/types';
import { GHOST_SPRITES, type GhostSprite } from '../data/ghosts';
import { PALETTE } from './palette';
import { paintGroundShadow, paintShape } from './paint';

/**
 * Soft-shaded Hollow House artwork, packed into one 16x8 atlas per actor at
 * preload. Frames keep their 32x40 world-space footprint.
 */
export const ANIMATIONS: Animation[] = [
  'idle', 'walk', 'run', 'work', 'repair', 'read', 'research',
  'attack', 'interact', 'combat', 'sleep', 'hurt',
];
export const FACINGS: Facing[] = ['up', 'down', 'left', 'right'];
export const FRAMES = 4;
export const FRAME_WIDTH = 32;
export const FRAME_HEIGHT = 40;
export const SPRITE_SHEET_COLUMNS = FACINGS.length * FRAMES;
export const SPRITE_SHEET_ROWS = ANIMATIONS.length;
export const CHARACTER_SPRITES = ['player', 'mike', 'sarah', 'dog', 'cat'] as const;
export const ALL_ACTOR_SPRITES = [...CHARACTER_SPRITES, ...GHOST_SPRITES] as const;

export const spriteSheetKey = (sprite: string): string => `actor_sheet_${sprite}`;

export function spriteFrameIndex(anim: Animation, facing: Facing, frame: number): number {
  const row = ANIMATIONS.indexOf(anim);
  const column = FACINGS.indexOf(facing) * FRAMES + ((frame % FRAMES) + FRAMES) % FRAMES;
  return row * SPRITE_SHEET_COLUMNS + column;
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
}

const pixel = (ctx: CanvasRenderingContext2D) => (x: number, y: number, w: number, h: number, color: string) => {
  paintShape(ctx, x, y, w, h, color);
};

interface HumanLook {
  skin: string;
  skinShadow: string;
  skinLight: string;
  hair: string;
  hairLight: string;
  shirt: string;
  shirtLight: string;
  trim: string;
  legs: string;
  boots: string;
  style: 'short' | 'cap' | 'long';
}

const LOOKS: Record<string, HumanLook> = {
  player: {
    skin: '#cf946f', skinShadow: '#9b614e', skinLight: '#efbd8c',
    hair: '#38272a', hairLight: '#60413a', shirt: '#c98a3f', shirtLight: '#e0ad5d',
    trim: '#a84d42', legs: '#40516a', boots: '#51382d', style: 'short',
  },
  mike: {
    skin: '#bd815f', skinShadow: '#87533f', skinLight: '#dfab7c',
    hair: '#30272a', hairLight: '#514044', shirt: '#527248', shirtLight: '#769252',
    trim: '#a94f43', legs: '#5b493a', boots: '#44352d', style: 'cap',
  },
  sarah: {
    skin: '#e0ae89', skinShadow: '#a96e59', skinLight: '#f4d0a7',
    hair: '#91482f', hairLight: '#bf7045', shirt: '#52718e', shirtLight: '#7793a8',
    trim: '#e5d6b5', legs: '#51435b', boots: '#47372e', style: 'long',
  },
};

function drawHumanAction(
  p: ReturnType<typeof pixel>,
  anim: Animation,
  facing: Facing,
  frame: number,
  look: HumanLook,
): void {
  const lift = (anim === 'repair' ? [2, -3, 1, -2] : [0, -5, -2, 3])[frame];
  const reach = [0, -2, -1, 1][frame];

  if (anim === 'work' || anim === 'repair') {
    if (facing === 'up') {
      p(12, 14 + lift, 2, 13, PALETTE.wood);
      p(13, 15 + lift, 1, 10, PALETTE.woodHighlight);
      p(8, 10 + lift, 8, 4, PALETTE.ink);
      p(9, 11 + lift, 5, 2, anim === 'repair' ? '#c9c6bb' : '#a9adb0');
      p(14, 12 + lift, 3, 2, '#777d80');
      p(10, 9 + lift, 3, 2, look.skin);
      return;
    }
    if (facing === 'down') {
      p(21, 19 + lift, 2, 13, PALETTE.wood);
      p(22, 20 + lift, 1, 10, PALETTE.woodHighlight);
      p(18, 16 + lift, 8, 4, PALETTE.ink);
      p(19, 17 + lift, 5, 2, anim === 'repair' ? '#c9c6bb' : '#a9adb0');
      p(24, 18 + lift, 3, 2, '#777d80');
      p(21, 29 + lift, 3, 2, look.skin);
      return;
    }
    p(24, 25 + lift, 2, 9, PALETTE.wood);
    p(24, 27 + lift, 1, 6, PALETTE.woodHighlight);
    p(21, 22 + lift, 8, 4, PALETTE.ink);
    p(20, 22 + lift, 5, 3, anim === 'repair' ? '#c9c6bb' : '#a9adb0');
    p(26, 23 + lift, 3, 3, '#777d80');
    p(23, 29 + lift, 3, 3, look.skin);
  } else if (anim === 'read' || anim === 'research') {
    const bookY = facing === 'up' ? 22 : facing === 'down' ? 24 : 23;
    p(8, bookY, 16, 8, PALETTE.ink);
    p(9, bookY, 7, 6, '#f4e9cc');
    p(16, bookY, 7, 6, '#e3d1aa');
    p(15, bookY, 2, 7, PALETTE.red);
    p(10, bookY + 1, 4, 1, '#aa9672');
    p(18, bookY + 1, 4, 1, '#aa9672');
    p(8, bookY + 3, 2, 4, look.skin);
    p(22, bookY + 3, 2, 4, look.skin);
    if (anim === 'research') {
      p(19, 20, 4, 1, '#b8db9b');
      p(21, 18, 1, 4, '#b8db9b');
      if (frame % 2) p(22, 18, 2, 2, PALETTE.gold);
    } else if (frame % 2) p(20, bookY + 2, 1, 1, PALETTE.gold);
  } else if (anim === 'attack') {
    const swing = [0, 3, 6, 2][frame];
    if (facing === 'up') {
      p(15, 3 + swing, 2, 16, PALETTE.wood);
      p(14, 2 + swing, 5, 4, '#c9c6bb');
      p(15, 3 + swing, 2, 2, '#f3e9d2');
      p(12, 16, 8, 3, PALETTE.gold);
    } else if (facing === 'down') {
      p(15, 20 + swing, 2, 14, PALETTE.wood);
      p(14, 30 + swing, 5, 4, '#c9c6bb');
      p(15, 31 + swing, 2, 2, '#f3e9d2');
      p(12, 19, 8, 3, PALETTE.gold);
    } else {
      p(25, 18 + swing, 2, 11, PALETTE.wood);
      p(26, 17 + swing, 2, 9, '#c9c6bb');
      p(27, 17 + swing, 1, 8, '#f3e9cf');
      p(23, 27 + swing, 7, 2, PALETTE.gold);
    }
  } else if (anim === 'combat') {
    const guard = frame % 2;
    if (facing === 'up') {
      p(8, 20 - guard, 16, 10, PALETTE.ink);
      p(10, 21 - guard, 12, 7, '#7d6550');
      p(13, 22 - guard, 6, 5, PALETTE.woodHighlight);
      p(15, 23 - guard, 2, 3, PALETTE.gold);
    } else if (facing === 'down') {
      p(8, 17 - guard, 16, 10, PALETTE.ink);
      p(10, 18 - guard, 12, 7, '#7d6550');
      p(13, 19 - guard, 6, 5, PALETTE.woodHighlight);
      p(15, 20 - guard, 2, 3, PALETTE.gold);
    } else {
      p(23, 20 + guard, 8, 11, PALETTE.ink);
      p(24, 21 + guard, 6, 8, '#7d6550');
      p(25, 22 + guard, 4, 5, PALETTE.woodHighlight);
      p(26, 23 + guard, 2, 3, PALETTE.gold);
    }
  } else if (anim === 'interact') {
    if (facing === 'up') {
      p(13, 20 + reach, 6, 7, PALETTE.ink);
      p(14, 21 + reach, 4, 5, look.shirtLight);
      p(15, 19 + reach, 3, 2, look.skinLight);
    } else if (facing === 'down') {
      p(13, 24 + reach, 6, 7, PALETTE.ink);
      p(14, 25 + reach, 4, 5, look.shirtLight);
      p(15, 30 + reach, 3, 2, look.skinLight);
    } else {
      p(23, 20 + reach, 5, 3, PALETTE.ink);
      p(25, 21 + reach, 6, 2, look.shirtLight);
      p(29, 20 + reach, 3, 3, look.skinLight);
    }
    if (frame === 1) p(facing === 'up' ? 15 : facing === 'down' ? 15 : 30, facing === 'up' ? 17 : facing === 'down' ? 31 : 18, 2, 2, PALETTE.gold);
  }
}

function volumeRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  radius = 4,
  outline: string | null = PALETTE.ink,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2));
  const shade = ctx.createLinearGradient(x, y, x + width, y + height);
  shade.addColorStop(0, 'rgba(255,255,255,.22)');
  shade.addColorStop(0.45, color);
  shade.addColorStop(1, 'rgba(27,22,28,.25)');
  ctx.fillStyle = shade;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function volumeEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  outline: string | null = PALETTE.ink,
): void {
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
  const shade = ctx.createLinearGradient(x, y, x + width, y + height);
  shade.addColorStop(0, 'rgba(255,255,255,.28)');
  shade.addColorStop(0.5, color);
  shade.addColorStop(1, 'rgba(27,22,28,.24)');
  ctx.fillStyle = shade;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawHuman(sprite: string, anim: Animation, facing: Facing, frame: number, ctx: CanvasRenderingContext2D): void {
  const p = pixel(ctx);
  const look = LOOKS[sprite] ?? LOOKS.player;
  const walking = anim === 'walk' || anim === 'run';
  const side = facing === 'left' || facing === 'right';
  const step = walking ? (anim === 'run' ? [0, 4, 0, -4][frame] : [0, 2, 0, -2][frame]) : 0;
  const bob = walking
    ? (anim === 'run' ? [0, -2, 0, 2][frame] : [0, -1, 0, 1][frame])
    : anim === 'idle' && frame === 2 ? -1 : anim === 'hurt' ? [0, 1, 0, -1][frame] : 0;

  paintGroundShadow(ctx, 16, 36, 11, 3.2, 0.48);

  ctx.save();
  if (side && facing === 'left') { ctx.translate(FRAME_WIDTH, 0); ctx.scale(-1, 1); }
  ctx.translate(0, bob);

  // Rounded limbs and a shaped jacket replace the old tile-like body blocks.
  volumeRect(ctx, 9 + step, 29, 6, 8, look.legs, 3);
  volumeRect(ctx, 17 - step, 29, 6, 8, look.legs, 3);
  volumeRect(ctx, 8 + step, 34, 8, 4, look.boots, 2);
  volumeRect(ctx, 16 - step, 34, 8, 4, look.boots, 2);
  volumeRect(ctx, 7, 20, 6, 11, look.shirt, 3);
  volumeRect(ctx, 19, 20, 6, 11, look.shirt, 3);
  volumeRect(ctx, 8, 18, 16, 13, look.shirt, 5);
  volumeRect(ctx, 10, 19, 6, 9, look.shirtLight, 3, null);
  volumeRect(ctx, 9, 28, 14, 3, look.trim, 1.5, null);
  volumeRect(ctx, 11, 16, 10, 5, look.skin, 3);
  volumeRect(ctx, 10, 18, 12, 3, look.trim, 2, null);
  volumeRect(ctx, 12, 27, 8, 2, PALETTE.gold, 1, null);
  const armSwing = walking ? [0, -1, 0, 1][frame] : 0;
  volumeRect(ctx, 5, 21 + armSwing, 5, 9, look.shirt, 2.5);
  volumeRect(ctx, 22, 21 - armSwing, 5, 9, look.shirt, 2.5);
  volumeEllipse(ctx, 5.5, 28 + armSwing, 4, 4, look.skin);
  volumeEllipse(ctx, 22.5, 28 - armSwing, 4, 4, look.skin);
  volumeRect(ctx, 11, 21, 2, 6, look.trim, 1, null);
  volumeRect(ctx, 19, 21, 2, 5, look.trim, 1, null);
  if (sprite === 'player') {
    volumeRect(ctx, 10, 20, 2, 8, look.trim, 1, null);
    volumeRect(ctx, 20, 20, 2, 8, look.trim, 1, null);
    volumeRect(ctx, 15, 23, 2, 4, PALETTE.gold, 1, null);
  }

  const headX = side ? 10 : 8;
  volumeEllipse(ctx, headX, 5, 16, 15, look.skin);
  volumeEllipse(ctx, headX + 1, 6, 14, 5, look.skinLight, null);

  if (facing === 'up') {
    volumeEllipse(ctx, 7, 3, 18, 17, look.hair);
    volumeEllipse(ctx, 10, 4, 11, 7, look.hairLight, null);
    volumeRect(ctx, 8, 13, 16, 7, look.hair, 3, null);
    volumeRect(ctx, 10, 18, 12, 2, look.trim, 1, null);
    volumeRect(ctx, 15, 20, 2, 7, look.shirtLight, 1, null);
  } else if (side) {
    volumeEllipse(ctx, 11, 3, 14, 11, look.hair);
    volumeRect(ctx, 11, 8, 4, 10, look.hair, 2, null);
    if (look.style === 'long') volumeRect(ctx, 22, 9, 4, 12, look.hair, 2, null);
    if (look.style === 'cap') {
      volumeRect(ctx, 10, 3, 15, 5, PALETTE.red, 2);
      volumeRect(ctx, 9, 7, 17, 2, '#c96a53', 1, null);
    }
    volumeEllipse(ctx, 18, 10, 2, 2, '#fff2d2', null);
    volumeEllipse(ctx, 19, 10, 1, 2, PALETTE.ink, null);
    volumeEllipse(ctx, 21, 13, 4, 2.5, look.skinLight, null);
    volumeRect(ctx, 20, 15, 3, 1.2, '#9e5149', 1, null);
    volumeEllipse(ctx, 10, 11, 3, 3, look.skinShadow, null);
  } else {
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.quadraticCurveTo(7, 4, 16, 3);
    ctx.quadraticCurveTo(25, 4, 24, 12);
    ctx.lineTo(22, 10);
    ctx.quadraticCurveTo(17, 12, 12, 10);
    ctx.lineTo(9, 13);
    ctx.closePath();
    ctx.fillStyle = look.hair;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (look.style === 'cap') {
      volumeEllipse(ctx, 8, 3, 16, 7, PALETTE.red);
      volumeRect(ctx, 7, 8, 19, 2, '#c96a53', 1, PALETTE.ink);
      volumeRect(ctx, 12, 2, 8, 3, '#d08355', 1.5, null);
    } else if (look.style === 'long') {
      volumeRect(ctx, 7, 10, 4, 11, look.hair, 2, null);
      volumeRect(ctx, 21, 10, 4, 11, look.hair, 2, null);
      volumeEllipse(ctx, 8, 15, 3, 5, look.hairLight, null);
      volumeEllipse(ctx, 21, 15, 3, 5, look.hairLight, null);
    } else {
      volumeEllipse(ctx, 11, 6, 5, 2, look.hairLight, null);
    }
    volumeEllipse(ctx, 10, 10, 5, 4, '#fff2d2', null);
    volumeEllipse(ctx, 18, 10, 5, 4, '#fff2d2', null);
    volumeEllipse(ctx, 12.5, 10.5, 1.7, 2.6, PALETTE.ink, null);
    volumeEllipse(ctx, 19.5, 10.5, 1.7, 2.6, PALETTE.ink, null);
    volumeEllipse(ctx, 10, 13, 3, 2, look.skinLight, null);
    volumeEllipse(ctx, 19, 13, 3, 2, look.skinShadow, null);
    volumeEllipse(ctx, 15, 13, 2, 2, look.skinShadow, null);
    volumeRect(ctx, 14, 16, 5, 1.4, '#a64f49', 1, null);
  }

  if (anim === 'hurt') {
    volumeRect(ctx, 7, 20, 18, 10, '#b96868', 4, null);
    volumeEllipse(ctx, 9, 20, 4, 2, '#e59a84', null);
    volumeEllipse(ctx, 17, 23, 2, 2, '#efe3bf', null);
  }
  drawHumanAction(p, anim, facing, frame, look);
  ctx.restore();

  if (anim === 'hurt' && frame % 2 === 0) {
    p(7, 5, 2, 2, '#ef9c82'); p(24, 8, 2, 2, '#ef9c82');
  }
}

function drawAnimal(sprite: 'dog' | 'cat', anim: Animation, facing: Facing, frame: number, ctx: CanvasRenderingContext2D): void {
  const p = pixel(ctx);
  const dog = sprite === 'dog';
  const base = dog ? '#9a6b48' : '#85818a';
  const light = dog ? '#c09061' : '#b7aeb1';
  const shadow = dog ? '#634735' : '#5b5963';
  const step = anim === 'run' ? [0, 3, 0, -3][frame] : anim === 'walk' ? [0, 2, 0, -2][frame] : 0;
  ctx.save();
  if (facing === 'left') { ctx.translate(FRAME_WIDTH, 0); ctx.scale(-1, 1); }

  if (anim === 'sleep') {
    paintGroundShadow(ctx, 16.5, 30, 12, 3, 0.4);
    volumeEllipse(ctx, 6, 19, 22, 11, base);
    volumeEllipse(ctx, 10, 21, 13, 7, light, null);
    volumeEllipse(ctx, 10, 11, 13, 13, base);
    volumeEllipse(ctx, 13, 12, 7, 7, light, null);
    volumeEllipse(ctx, 13, 18, 8, 2, dog ? '#d1ac7c' : shadow, null);
    if (dog) {
      volumeEllipse(ctx, 9, 12, 5, 7, shadow, null);
      volumeEllipse(ctx, 20, 12, 5, 7, shadow, null);
    } else {
      ctx.beginPath();
      ctx.moveTo(11, 15); ctx.lineTo(10, 5); ctx.quadraticCurveTo(15, 7, 16, 12); ctx.closePath();
      ctx.fillStyle = base; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(17, 12); ctx.quadraticCurveTo(20, 6, 25, 5); ctx.lineTo(23, 16); ctx.closePath();
      ctx.fillStyle = base; ctx.fill();
    }
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '600 7px Nunito, sans-serif';
    ctx.fillText('z', 23, 17 - (frame % 2));
    ctx.fillText('z', 27, 13 - (frame % 2));
    ctx.restore();
    return;
  }

  paintGroundShadow(ctx, 16, 30, 11, 3.2, 0.42);
  ctx.beginPath();
  ctx.moveTo(10, 17); ctx.quadraticCurveTo(4, 16, 6, 22); ctx.lineTo(10, 26);
  ctx.strokeStyle = shadow; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  volumeEllipse(ctx, 7, 14, 19, 15, base);
  volumeEllipse(ctx, 10, 15, 9, 8, light, null);
  volumeEllipse(ctx, 11 + step, 25, 5, 6, shadow);
  volumeEllipse(ctx, 20 - step, 25, 5, 6, shadow);

  if (facing === 'up') {
    volumeEllipse(ctx, 10, 8, 13, 11, base);
    if (dog) {
      volumeEllipse(ctx, 8, 9, 5, 7, shadow);
      volumeEllipse(ctx, 21, 9, 5, 7, shadow);
    } else {
      ctx.beginPath();
      ctx.moveTo(11, 14); ctx.lineTo(10, 4); ctx.quadraticCurveTo(15, 7, 16, 12); ctx.closePath();
      ctx.fillStyle = base; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(17, 12); ctx.quadraticCurveTo(20, 6, 25, 4); ctx.lineTo(23, 15); ctx.closePath();
      ctx.fillStyle = base; ctx.fill();
    }
  } else if (facing === 'down') {
    volumeEllipse(ctx, 10, 7, 14, 13, base);
    if (dog) {
      volumeEllipse(ctx, 8, 9, 6, 8, shadow);
      volumeEllipse(ctx, 21, 9, 6, 8, shadow);
      volumeEllipse(ctx, 14, 14, 8, 5, '#d1ac7c', null);
      volumeEllipse(ctx, 17, 14, 3, 2, PALETTE.ink, null);
    } else {
      ctx.beginPath();
      ctx.moveTo(12, 13); ctx.lineTo(10, 3); ctx.quadraticCurveTo(16, 6, 16, 12); ctx.closePath();
      ctx.fillStyle = base; ctx.fill(); ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(17, 12); ctx.quadraticCurveTo(20, 6, 25, 3); ctx.lineTo(22, 14); ctx.closePath();
      ctx.fillStyle = base; ctx.fill(); ctx.stroke();
      volumeEllipse(ctx, 13, 12, 3, 3, '#f3e4c1', null);
      volumeEllipse(ctx, 19, 12, 3, 3, '#f3e4c1', null);
      volumeEllipse(ctx, 14, 13, 1.5, 2, PALETTE.ink, null);
      volumeEllipse(ctx, 20, 13, 1.5, 2, PALETTE.ink, null);
      volumeEllipse(ctx, 17, 15, 4, 3, shadow, null);
    }
  } else {
    volumeEllipse(ctx, 11, 8, 14, 11, base);
    if (dog) {
      volumeEllipse(ctx, 9, 10, 6, 8, shadow);
      volumeEllipse(ctx, 20, 12, 7, 5, '#d1ac7c', null);
      volumeEllipse(ctx, 25, 13, 2, 2, PALETTE.ink, null);
    } else {
      ctx.beginPath();
      ctx.moveTo(12, 13); ctx.lineTo(11, 3); ctx.quadraticCurveTo(17, 7, 16, 13); ctx.closePath();
      ctx.fillStyle = base; ctx.fill(); ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(17, 13); ctx.quadraticCurveTo(21, 6, 26, 4); ctx.lineTo(23, 15); ctx.closePath();
      ctx.fillStyle = base; ctx.fill(); ctx.stroke();
      volumeEllipse(ctx, 20, 11, 3, 3, '#f3e4c1', null);
      volumeEllipse(ctx, 21, 12, 1.5, 1.5, PALETTE.ink, null);
    }
  }
  volumeRect(ctx, 12, 18, 9, 2, PALETTE.red, 1, null);
  volumeEllipse(ctx, 18, 17.5, 3, 3, PALETTE.gold, null);

  if (anim === 'work' || anim === 'repair') {
    p(17, 18 + (frame % 2), 6, 2, shadow);
    p(22, 19 + (frame % 2), 3, 2, light);
    p(facing === 'up' ? 14 : 24, 22, 2, 2, PALETTE.grassLight);
  } else if (anim === 'attack') {
    const lunge = frame % 2 ? 2 : 0;
    p(facing === 'up' ? 12 : 8, 21, 7 + lunge, 5, shadow);
    p(facing === 'down' ? 18 : 16, 21, 5 + lunge, 4, light);
    p(16, 20, 4, 3, PALETTE.ink);
  } else if (anim === 'combat') {
    p(8, 11, 3, 3, light);
    p(21, 10 - (frame % 2), 3, 3, light);
    p(10, 13, 2, 2, PALETTE.ink);
    p(22, 13, 2, 2, PALETTE.ink);
    p(17, 5 - (frame % 2), 2, 3, dog ? '#9a6b48' : '#85818a');
  } else if (anim === 'interact') {
    const pawY = 25 + (frame % 2);
    if (facing === 'up') p(19, pawY - 3, 5, 4, light);
    else if (facing === 'down') p(19, pawY + 2, 5, 4, light);
    else p(facing === 'left' ? 7 : 22, pawY, 5, 4, light);
  } else if (anim === 'hurt') {
    volumeEllipse(ctx, 9, 16, 5, 4, '#d98278', null);
    volumeEllipse(ctx, 19, 16, 5, 4, '#d98278', null);
    if (frame % 2 === 0) { p(8, 5, 2, 2, '#ef9c82'); p(24, 7, 2, 2, '#ef9c82'); }
  }
  ctx.restore();
}

function drawSleep(frame: number, look: HumanLook, facing: Facing, ctx: CanvasRenderingContext2D): void {
  // A distinct side-lying pose, not a standing character hidden under a bed.
  paintGroundShadow(ctx, 17, 31, 12, 3, 0.44);
  ctx.save();
  if (facing === 'left') { ctx.translate(FRAME_WIDTH, 0); ctx.scale(-1, 1); }
  volumeEllipse(ctx, 5, 21, 23, 10, '#736085');
  volumeEllipse(ctx, 7, 22, 18, 4, '#b59db5', null);
  const headX = facing === 'right' || facing === 'left' ? 16 : 8;
  volumeEllipse(ctx, headX, 15, 10, 11, look.skin);
  volumeEllipse(ctx, headX + 1, 16, 7, 4, look.skinLight, null);
  volumeEllipse(ctx, headX, 14, 9, 5, look.hair);
  if (facing === 'up') {
    volumeEllipse(ctx, headX + 1, 15, 8, 8, look.hair);
    volumeEllipse(ctx, headX + 3, 16, 4, 3, look.hairLight, null);
  } else if (facing === 'down') {
    ctx.beginPath();
    ctx.moveTo(headX + 2, 21);
    ctx.quadraticCurveTo(headX + 4, 22, headX + 6, 21);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(headX + 5, 21);
    ctx.quadraticCurveTo(headX + 7, 22, headX + 8, 20);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '600 7px Nunito, sans-serif';
  ctx.fillText('z', 23, 20 - (frame % 2));
  ctx.fillText('z', 27, 16 - (frame % 2));
  ctx.restore();
}

export function drawCharacter(sprite: string, anim: Animation, facing: Facing, frame: number): HTMLCanvasElement {
  const [c, ctx] = canvas(FRAME_WIDTH, FRAME_HEIGHT);
  const normalizedFrame = ((frame % FRAMES) + FRAMES) % FRAMES;
  if (sprite === 'dog' || sprite === 'cat') {
    drawAnimal(sprite, anim, facing, normalizedFrame, ctx);
    return c;
  }
  const look = LOOKS[sprite] ?? LOOKS.player;
  if (anim === 'sleep') drawSleep(normalizedFrame, look, facing, ctx);
  else drawHuman(sprite, anim, facing, normalizedFrame, ctx);
  return c;
}

export function createCharacterSheet(sprite: string): HTMLCanvasElement {
  const [sheet, ctx] = canvas(FRAME_WIDTH * SPRITE_SHEET_COLUMNS, FRAME_HEIGHT * SPRITE_SHEET_ROWS);
  for (let a = 0; a < ANIMATIONS.length; a++)
    for (let d = 0; d < FACINGS.length; d++)
      for (let f = 0; f < FRAMES; f++) {
        const x = (d * FRAMES + f) * FRAME_WIDTH;
        const y = a * FRAME_HEIGHT;
        const frame = (GHOST_SPRITES as readonly string[]).includes(sprite)
          ? drawGhost(f, ANIMATIONS[a] === 'hurt', sprite as GhostSprite, FACINGS[d], ANIMATIONS[a])
          : drawCharacter(sprite, ANIMATIONS[a], FACINGS[d], f);
        ctx.drawImage(frame, x, y);
      }
  return sheet;
}

const GHOST_LOOKS: Record<GhostSprite, { body: string; highlight: string; shade: string; eyes: string }> = {
  ghost: { body: '#b7e7dc', highlight: '#e0f5e7', shade: '#659d9b', eyes: '#302b50' },
  haunter: { body: '#d2b6ee', highlight: '#f1dcff', shade: '#8d6cb8', eyes: '#35284e' },
  shade: { body: '#9c8ad3', highlight: '#cbb7ef', shade: '#5e529d', eyes: '#27233e' },
  phantom: { body: '#c4ebf2', highlight: '#f2ffff', shade: '#72b8ca', eyes: '#31506d' },
  revenant: { body: '#9fe0d7', highlight: '#dcfff0', shade: '#4eaaa6', eyes: '#35445f' },
  specter: { body: '#b9a2ed', highlight: '#e8d4ff', shade: '#7959ae', eyes: '#33254f' },
};

export function drawGhost(
  frame: number,
  hurt: boolean,
  variant: GhostSprite = 'ghost',
  facing: Facing = 'down',
  anim: Animation = hurt ? 'hurt' : 'idle',
): HTMLCanvasElement {
  const [c, ctx] = canvas(FRAME_WIDTH, FRAME_HEIGHT);
  const p = pixel(ctx);
  const look = GHOST_LOOKS[variant];
  const bob = anim === 'sleep' ? [1, 0, -1, 0][frame % FRAMES]
    : anim === 'run' ? [-1, 2, -1, 0][frame % FRAMES]
      : [0, 1, 0, -1][frame % FRAMES];
  const sway = anim === 'attack' || anim === 'combat' ? [0, 2, -1, 1][frame % FRAMES] : [0, 1, 0, -1][frame % FRAMES];
  const body = hurt ? '#f0c2c8' : look.body;
  const shade = hurt ? '#b76c86' : look.shade;
  const highlight = hurt ? '#ffe0dc' : look.highlight;
  const ink = '#302c48';

  paintGroundShadow(ctx, 16, 36, 11, 2.8, 0.36);
  // One flowing silhouette gives every ghost a soft, floating outline.
  ctx.beginPath();
  ctx.moveTo(12, 7 + bob);
  ctx.quadraticCurveTo(14, 4 + bob, 18, 6 + bob);
  ctx.quadraticCurveTo(23, 7 + bob, 24, 14 + bob);
  ctx.lineTo(28, 21 + bob);
  ctx.quadraticCurveTo(29, 25 + bob, 25, 25 + bob);
  ctx.lineTo(23, 23 + bob);
  ctx.lineTo(25 - sway, 31 + bob);
  ctx.quadraticCurveTo(24 - sway, 35 + bob, 20 - sway, 32 + bob);
  ctx.quadraticCurveTo(17, 29 + bob, 16, 34 + bob);
  ctx.quadraticCurveTo(14, 36 + bob, 12, 32 + bob);
  ctx.lineTo(9 + sway, 25 + bob);
  ctx.quadraticCurveTo(4, 29 + bob, 4, 24 + bob);
  ctx.lineTo(7, 16 + bob);
  ctx.quadraticCurveTo(7, 9 + bob, 12, 7 + bob);
  ctx.closePath();
  const ghostFill = ctx.createLinearGradient(7, 6 + bob, 25, 34 + bob);
  ghostFill.addColorStop(0, highlight);
  ghostFill.addColorStop(0.44, body);
  ghostFill.addColorStop(1, shade);
  ctx.fillStyle = ghostFill;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Species-specific crowns and trailing edges echo the supplied ghost lineup.
  if (variant === 'haunter') {
    p(5, 12 + bob, 4, 5, shade); p(24, 11 + bob, 4, 6, shade);
    p(11, 4 + bob, 3, 3, highlight); p(19, 4 + bob, 3, 3, body);
  } else if (variant === 'shade') {
    p(10, 4 + bob, 12, 4, ink); p(12, 3 + bob, 8, 2, shade);
    p(8, 24 + bob, 4, 7, shade); p(21, 23 + bob, 4, 8, shade);
  } else if (variant === 'phantom') {
    p(2, 15 + bob, 6, 6, ink); p(24, 14 + bob, 6, 6, ink);
    p(4, 17 + bob, 5, 5, body); p(23, 16 + bob, 5, 6, body);
    p(10, 30 + bob, 4, 6, shade); p(19, 29 + bob, 4, 7, shade);
  } else if (variant === 'revenant') {
    p(10, 4 + bob, 3, 4, ink); p(19, 4 + bob, 3, 4, ink);
    p(11, 4 + bob, 1, 2, highlight); p(20, 4 + bob, 1, 2, body);
    p(6, 28 + bob, 5, 7, shade); p(21, 28 + bob, 5, 7, shade);
  } else if (variant === 'specter') {
    p(9, 5 + bob, 4, 4, ink); p(19, 5 + bob, 4, 4, ink);
    p(10, 5 + bob, 2, 3, highlight); p(20, 5 + bob, 2, 3, body);
    p(4, 25 + bob, 5, 7, shade); p(23, 24 + bob, 5, 8, shade);
  }

  volumeEllipse(ctx, 10, 9 + bob, 12, 5, highlight, null);
  volumeEllipse(ctx, 8, 14 + bob, 8, 12, body, null);
  volumeEllipse(ctx, 17, 15 + bob, 8, 11, body, null);
  volumeEllipse(ctx, 9, 23 + bob, 6, 7, shade, null);
  if (facing === 'up') {
    p(10, 14 + bob, 12, 2, shade);
    p(12, 16 + bob, 8, 4, body);
    p(14, 18 + bob, 4, 2, highlight);
  } else if (facing === 'left' || facing === 'right') {
    const left = facing === 'left';
    p(left ? 8 : 19, 16 + bob, 4, 6, look.eyes);
    p(left ? 9 : 20, 16 + bob, 1, 2, '#fff4d3');
    p(left ? 13 : 17, 21 + bob, 3, hurt ? 3 : 1, ink);
    p(left ? 6 : 24, 22 + bob, 2, 2, hurt ? '#ffa9ae' : highlight);
  } else {
    const closed = anim === 'sleep';
    p(10, 16 + bob, 3, closed ? 1 : 5, look.eyes);
    p(20, 16 + bob, 3, closed ? 1 : 5, look.eyes);
    if (!closed) {
      p(11, 16 + bob, 1, 2, '#fff4d3');
      p(21, 16 + bob, 1, 2, '#fff4d3');
    }
    p(14, 22 + bob, 5, hurt ? 3 : anim === 'attack' ? 3 : 1, ink);
    p(8, 22 + bob, 2, 2, hurt ? '#ffa9ae' : highlight);
    p(23, 22 + bob, 2, 2, hurt ? '#ffa9ae' : highlight);
  }
  if (anim === 'attack') {
    p(facing === 'left' ? 2 : 24, 18 + bob, 6, 5, body);
    p(facing === 'left' ? 3 : 26, 19 + bob, 3, 2, highlight);
  } else if (anim === 'combat') {
    p(3, 16 + bob, 7, 3, shade);
    p(22, 15 + bob, 7, 3, shade);
    p(4, 15 + bob, 3, 2, highlight);
    p(25, 14 + bob, 3, 2, highlight);
  } else if (anim === 'hurt' && frame % 2 === 0) {
    p(8, 5 + bob, 3, 2, '#ffa9ae');
    p(23, 7 + bob, 3, 2, '#ffa9ae');
  }
  return c;
}
