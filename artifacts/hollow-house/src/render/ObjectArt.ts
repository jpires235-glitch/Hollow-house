import { TILE, MAP_HEIGHT, MAP_WIDTH, WILDS_ROW } from '../config/Constants';
import type { InteractiveObject } from '../entities/InteractiveObject';
import { Door } from '../world/Door';
import { ROOMS } from '../world/RoomManager';
import { RUIN_DRESSING } from '../world/RuinDressing';
import { HOUSE_LAYOUT } from '../world/TileMap';
import { PALETTE } from './palette';
import { paintEllipse, paintShape } from './paint';
import { canvas } from './SpriteFactory';

const noise = (x: number, y: number) => Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;

/** The static floor and walls, baked once. */
export function drawHouse(): HTMLCanvasElement {
  const [c, ctx] = canvas(MAP_WIDTH * TILE, MAP_HEIGHT * TILE);
  const p = (x: number, y: number, w: number, h: number, color: string) => {
    if (w >= TILE - 1 && h >= TILE - 1) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    } else {
      paintShape(ctx, x, y, w, h, color);
    }
  };
  HOUSE_LAYOUT.forEach((row, ty) => [...row].forEach((tile, tx) => {
    const x = tx * TILE;
    const y = ty * TILE;
    if (tile === '#') {
      const faceVisible = HOUSE_LAYOUT[ty + 1]?.[tx] !== '#';
      p(x, y, TILE, TILE, PALETTE.ink);
      p(x + 2, y + 2, TILE - 4, TILE - 4, PALETTE.wood);
      p(x + 3, y + 3, TILE - 6, 2, PALETTE.woodHighlight);
      p(x + 3, y + 5, 2, 6, PALETTE.woodLight);
      p(x + 5, y + 5, TILE - 10, 1, '#9c6d43');
      if (faceVisible) {
        p(x, y + 10, TILE, 22, '#d2bd91');
        p(x, y + 10, TILE, 2, '#ead6aa');
        p(x, y + 26, TILE, 6, PALETTE.wood);
        p(x, y + 30, TILE, 2, PALETTE.woodDark);
        p(x + 5, y + 13, 1, 10, '#b7a077');
        p(x + 15, y + 12, 2, 14, '#c4ad82');
        p(x + 26, y + 14, 1, 9, '#b7a077');
      }
      return;
    }
    if (tile === 'r') {
      p(x, y, TILE, TILE, PALETTE.stoneShadow);
      p(x + 1, y + 2, 14, 12, PALETTE.stone); p(x + 2, y + 3, 12, 2, PALETTE.stoneLight);
      p(x + 17, y + 2, 14, 12, '#686873'); p(x + 18, y + 3, 11, 2, '#98949a');
      p(x + 1, y + 17, 8, 13, '#66636e'); p(x + 2, y + 18, 6, 2, '#8d8990');
      p(x + 11, y + 17, 20, 13, PALETTE.stone); p(x + 12, y + 18, 17, 2, PALETTE.stoneLight);
      p(x + 14, y + 6, 2, 5, PALETTE.stoneShadow); p(x + 24, y + 20, 2, 6, PALETTE.stoneShadow);
      return;
    }
    if (tile === '_' || tile === ':') {
      const ruinFloor = ty >= 58 && ty <= 68 ? '#625d70' : ty >= 41 ? '#69666b' : '#6c6963';
      p(x, y, TILE, TILE, tile === ':' ? PALETTE.grassShadow : ruinFloor);
      if (tile === ':') {
        p(x + 2, y, 28, TILE, PALETTE.dirt);
        p(x + 4, y, 23, 2, PALETTE.dirtLight);
        p(x + 8, y + 6, 6, 3, '#b49a70');
        p(x + 19, y + 21, 7, 4, PALETTE.dirtShadow);
        p(x + 5, y + 27, 4, 2, '#66513d');
        p(x + 24, y + 8, 3, 2, '#917a5c');
        const wear = Math.floor(noise(tx + 3, ty + 5) * 3);
        if (wear === 0) {
          p(x + 3, y + 14, 5, 2, PALETTE.dirtShadow);
          p(x + 24, y + 24, 4, 2, PALETTE.dirtLight);
        } else if (wear === 1) {
          p(x + 24, y + 13, 4, 2, '#8f795c');
          p(x + 6, y + 23, 3, 2, '#877256');
        } else {
          p(x + 3, y + 8, 4, 2, PALETTE.dirtLight);
          p(x + 23, y + 19, 4, 2, PALETTE.dirtShadow);
        }
      } else if (ty < WILDS_ROW) {
        p(x, y + 31, TILE, 1, 'rgba(0,0,0,.16)');
        p(x + 31, y, 1, TILE, 'rgba(0,0,0,.16)');
        if (noise(tx, ty) > 0.52) p(x + 5, y + 10, 11, 2, 'rgba(38,25,30,.14)');
        if (noise(ty, tx) > 0.6) p(x + 20, y + 22, 7, 2, 'rgba(238,219,174,.12)');
      } else if (tile === '_') {
        const stain = noise(tx + 37, ty + 91);
        if (stain > 0.66) {
          p(x + 4 + Math.floor(stain * 11), y + 7 + Math.floor(noise(ty, tx + 19) * 15), 5, 2,
            'rgba(34,31,35,.16)');
        }
        if (noise(tx + 73, ty + 12) > 0.91) {
          p(x + 7, y + 23, 7, 1, 'rgba(39,35,38,.24)');
          p(x + 12, y + 24, 1, 3, 'rgba(39,35,38,.24)');
          p(x + 13, y + 26, 5, 1, 'rgba(39,35,38,.24)');
        }
        if (noise(tx + 8, ty + 61) > 0.83)
          p(x + 21, y + 9, 3, 2, 'rgba(178,161,145,.17)');
      } else {
        if (noise(tx + 8, ty) > 0.52)
          paintEllipse(ctx, x + 8 + noise(tx, ty) * 16, y + 7 + noise(ty, tx) * 18, 2.3, 1.2, 'rgba(38,25,30,.20)', null);
        if (noise(ty + 4, tx) > 0.62)
          paintEllipse(ctx, x + 20, y + 22, 1.5, 1.1, 'rgba(238,219,174,.18)', null);
        if (noise(tx + 5, ty + 2) > 0.91) {
          ctx.beginPath();
          ctx.moveTo(x + 7, y + 7);
          ctx.quadraticCurveTo(x + 10, y + 13, x + 8, y + 18);
          ctx.strokeStyle = 'rgba(38,25,30,.24)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      return;
    }
    if (tile === 'd') {
      const scatter = noise(tx, ty);
      p(x, y, TILE, TILE, PALETTE.grass);
      p(x + 2, y + 3, 12, 7, PALETTE.grassMid);
      p(x + 18, y + 20, 11, 8, PALETTE.grassShadow);
      p(x + 5, y + 23, 8, 2, '#26282b');
      p(x + 6, y + 20, 7, 4, PALETTE.stoneShadow);
      p(x + 7, y + 20, 4, 2, PALETTE.stoneLight);
      p(x + 17, y + 13, 11, 2, PALETTE.bark);
      p(x + 19, y + 11, 7, 2, PALETTE.woodLight);
      p(x + 23, y + 10, 2, 1, PALETTE.woodHighlight);
      if (scatter > 0.42) {
        p(x + 13, y + 6, 2, 5, PALETTE.grassLight);
        p(x + 12, y + 7, 4, 2, PALETTE.leafLight);
        p(x + 29, y + 24, 2, 2, '#ba9f61');
      } else {
        p(x + 14, y + 16, 4, 3, PALETTE.dirt);
        p(x + 16, y + 15, 2, 1, PALETTE.dirtLight);
        p(x + 2, y + 12, 2, 4, PALETTE.leafLight);
      }
      return;
    }
    if (tile === ',' || tile === 'T' || tile === 'f' || tile === 'g' || tile === 's' || tile === 'c' || tile === 'b') {
      p(x, y, TILE, TILE, PALETTE.grass);
      for (let i = 0; i < 8; i++) {
        const gx = x + Math.floor(noise(tx + i * 2, ty + i) * 28);
        const gy = y + Math.floor(noise(tx + i, ty + i * 3) * 27);
        const green = [PALETTE.grassShadow, PALETTE.grassMid, PALETTE.grassLight][i % 3];
        paintEllipse(ctx, gx + 1.4, gy + 1.4, 1.2 + (i % 2) * 0.3, 0.8 + (i % 3) * 0.2, green, null);
        if (i % 3 === 0) paintEllipse(ctx, gx + 2, gy, 0.8, 1.2, PALETTE.leafLight, null);
      }
      if (noise(tx, ty) > 0.92) {
        paintEllipse(ctx, x + 14, y + 14, 2.5, 2, '#d8b963');
        paintEllipse(ctx, x + 14, y + 13, 1.2, 1, '#f0dc87', null);
        paintShape(ctx, x + 13.5, y + 15, 1.2, 3, '#657b45', 0.4);
      }
      if (tile === 'f') {
        const flowerX = 5 + Math.floor(noise(tx + 7, ty + 3) * 20);
        const flowerY = 7 + Math.floor(noise(tx + 2, ty + 9) * 17);
        paintShape(ctx, x + flowerX + 1, y + flowerY + 2, 3, 1.5, '#567843', 0.6);
        paintEllipse(ctx, x + flowerX + 2, y + flowerY + 1, 1.2, 1.1, '#e7cf82', null);
        paintEllipse(ctx, x + flowerX + 4, y + flowerY + 2, 1.1, 1, '#d99575', null);
        if (noise(tx + 4, ty + 6) > 0.55) {
          paintShape(ctx, x + 24, y + 24, 4, 1.5, '#567843', 0.6);
          paintEllipse(ctx, x + 26, y + 23, 1.1, 1, '#dbbb72', null);
        }
      } else if (tile === 'g') {
        const tuftX = 5 + Math.floor(noise(tx + 5, ty + 8) * 20);
        const tuftY = 13 + Math.floor(noise(tx + 9, ty + 1) * 13);
        p(x + tuftX, y + tuftY + 3, 2, 4, '#557643');
        p(x + tuftX + 2, y + tuftY, 2, 7, PALETTE.grassLight);
        p(x + tuftX + 4, y + tuftY + 2, 2, 5, '#6b8a4d');
      } else if (tile === 's') {
        const stoneX = 7 + Math.floor(noise(tx + 11, ty + 4) * 17);
        const stoneY = 8 + Math.floor(noise(tx + 6, ty + 12) * 16);
        p(x + stoneX, y + stoneY + 3, 7, 3, '#42474b');
        p(x + stoneX + 1, y + stoneY + 1, 6, 3, '#777a78');
        p(x + stoneX + 2, y + stoneY, 3, 2, '#a19b8c');
        const pebbleX = 4 + Math.floor(noise(tx + 31, ty + 17) * 20);
        const pebbleY = 20 + Math.floor(noise(tx + 12, ty + 27) * 7);
        p(x + pebbleX, y + pebbleY + 2, 5, 2, '#45484a');
        p(x + pebbleX + 1, y + pebbleY, 4, 2, '#8b8c83');
      } else if (tile === 'c') {
        const stalks = [6, 14, 22];
        stalks.forEach((stem, index) => {
          const lean = Math.floor(noise(tx + index * 9, ty + 23) * 3) - 1;
          const height = 8 + Math.floor(noise(tx + 18, ty + index * 7) * 5);
          p(x + stem, y + 29 - height, 2, height, index === 1 ? '#657948' : '#777947');
          p(x + stem - 3 + lean, y + 22 - height, 5, 2, '#85804a');
          p(x + stem + 1, y + 19 - height, 4, 2, '#9a8b53');
          p(x + stem - 2, y + 24 - height, 4, 2, '#697c46');
        });
        p(x + 4, y + 29, 25, 2, 'rgba(54,47,34,.24)');
      } else if (tile === 'b') {
        p(x + 4, y + 23, 14, 3, 'rgba(36,30,30,.28)');
        p(x + 6, y + 16, 12, 7, '#496486');
        p(x + 7, y + 14, 11, 7, '#ded0ad');
        p(x + 8, y + 15, 8, 2, '#f0e6cc');
        p(x + 17, y + 20, 10, 6, '#a8463a');
        p(x + 18, y + 18, 9, 6, '#d8c9a7');
        p(x + 19, y + 19, 6, 1, '#f1e6c7');
        p(x + 23, y + 14, 4, 2, '#d8c9a7');
      }
      if (tile === 'T' && ty < WILDS_ROW) {
        const canopyTone = noise(tx, ty);
        const canopy = canopyTone > 0.62 ? '#385f40' : PALETTE.leaf;
        const glint = canopyTone > 0.45 ? '#88a258' : PALETTE.leafLight;
        paintShape(ctx, x + 13, y + 18, 7, 14, PALETTE.bark, 0.32);
        paintShape(ctx, x + 15, y + 20, 3, 9, '#8b5e3b', 0.4);
        paintEllipse(ctx, x + 16, y + 18, 14, 11, PALETTE.leafShadow);
        paintEllipse(ctx, x + 13, y + 12, 10, 12, PALETTE.leafDark);
        paintEllipse(ctx, x + 20, y + 13, 9, 10, canopy);
        paintEllipse(ctx, x + 12 + (canopyTone > 0.5 ? 1 : 0), y + 11, 8, 10, canopy);
        paintEllipse(ctx, x + 12, y + 8, 5, 5, glint);
        paintEllipse(ctx, x + 20, y + 10, 3, 3, PALETTE.leafLight);
        if (canopyTone > 0.72) {
          paintEllipse(ctx, x + 20, y + 8, 2.5, 2, '#799550');
          paintEllipse(ctx, x + 8, y + 16, 2.5, 2, '#365b3d');
        } else {
          paintEllipse(ctx, x + 16, y + 9, 2, 1.5, '#89a25b');
          paintEllipse(ctx, x + 22, y + 17, 2, 1.5, '#365b3d');
        }
      }
      if (tx === 24 && ty < 20) { p(x + 4, y + 2, 24, 12, '#8b8172'); p(x + 6, y + 18, 20, 11, '#7d7467'); }
      return;
    }
    const room = ROOMS.find((r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h);
    p(x, y, TILE, TILE, room?.floor ?? '#94663f');
    if (room?.id === 'kitchen') {
      if ((tx + ty) % 2) p(x, y, TILE, TILE, '#b9a47c');
      p(x + 2, y + 2, TILE - 4, 2, '#cfba8b');
      p(x + 2, y + TILE - 3, TILE - 4, 1, '#796849');
    } else {
      p(x, y + 15, TILE, 1, 'rgba(40,20,10,.22)');
      p(x, y + 31, TILE, 1, 'rgba(40,20,10,.28)');
      p(x + Math.floor(noise(tx, ty) * 30), y + 2, 1, 12, 'rgba(40,20,10,.2)');
      p(x + Math.floor(noise(ty, tx) * 30), y + 17, 1, 13, 'rgba(40,20,10,.24)');
      p(x + 2, y + 2, 5, 1, 'rgba(238,211,158,.2)');
      if (noise(tx * 3, ty) > 0.88) p(x + 19, y + 6, 4, 1, 'rgba(70,43,30,.24)');
    }
  }));
  drawRuinDressing(ctx, p);
  // Rugs
  for (const [rx, ry, rw, rh, color] of [[12, 9, 5, 5, '#7d3f3a'], [13, 3, 3, 3, '#3f5572'], [22, 10, 5, 4, '#6b6a3c']] as const) {
    p(rx * TILE, ry * TILE, rw * TILE, rh * TILE, color);
    ctx.strokeStyle = '#e1c88f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(rx * TILE + 5, ry * TILE + 5, rw * TILE - 10, rh * TILE - 10, 5);
    ctx.stroke();
  }
  ctx.font = '600 12px Fraunces, Georgia, serif';
  ctx.fillStyle = 'rgba(255,240,205,.6)';
  ctx.textAlign = 'center';
  for (const r of ROOMS) if (r.id !== 'yard') ctx.fillText(r.name, (r.x + r.w / 2) * TILE, (r.y + r.h) * TILE - 6);
  return c;
}

function drawRuinDressing(
  ctx: CanvasRenderingContext2D,
  p: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  for (const prop of RUIN_DRESSING) {
    const x = prop.x * TILE;
    const y = prop.y * TILE;
    const w = prop.w * TILE;
    const h = prop.h * TILE;
    p(x + 4, y + h - 4, w - 8, 3, 'rgba(27,25,29,.48)');

    switch (prop.style) {
      case 'libraryShelf':
        p(x + 3, y + 4, w - 6, h - 8, '#382820');
        p(x + 5, y + 6, w - 10, h - 13, '#79543a');
        p(x + 6, y + 16, w - 12, 3, '#3b2a24');
        p(x + 6, y + 26, w - 12, 3, '#3b2a24');
        for (let i = 0; i < prop.w * 3; i++) {
          const bx = x + 8 + i * 9;
          const colors = ['#a8463a', '#48698a', '#c99b43', '#5d7c4c'];
          p(bx, y + 7 + (i % 2), 5, 8, colors[i % colors.length]);
          if (i % 3 !== 1) p(bx + 1, y + 18 + (i % 2), 5, 7, colors[(i + 2) % colors.length]);
        }
        p(x + w - 14, y + 8, 2, 9, '#5b4636');
        break;
      case 'readingTable':
        p(x + 8, y + 9, w - 16, 13, '#6d482f');
        p(x + 10, y + 8, w - 20, 3, '#bd8b55');
        p(x + 12, y + 22, 4, 8, '#503526');
        p(x + w - 16, y + 22, 4, 8, '#503526');
        p(x + 20, y + 11, 13, 7, '#e4d8b8');
        p(x + 24, y + 12, 2, 5, '#ab9b7a');
        p(x + w - 32, y + 12, 11, 6, '#d7c79f');
        break;
      case 'readerChair':
        p(x + 9, y + 13, 15, 10, '#593c2b');
        p(x + 8, y + 5, 18, 9, '#805537');
        p(x + 10, y + 24, 3, 6, '#493226');
        p(x + 21, y + 24, 3, 6, '#493226');
        break;
      case 'bookCrate':
        p(x + 4, y + 16, 24, 12, '#563b2c');
        p(x + 5, y + 14, 22, 3, '#a17146');
        p(x + 8, y + 9, 5, 9, '#a8463a');
        p(x + 14, y + 7, 5, 11, '#48698a');
        p(x + 20, y + 11, 5, 7, '#c99b43');
        break;
      case 'wallLamp':
        p(x + 12, y + 5, 9, 4, '#614633');
        p(x + 15, y + 8, 3, 5, '#4c382b');
        p(x + 9, y + 12, 15, 10, '#7e6650');
        p(x + 12, y + 14, 9, 6, '#e3b85c');
        p(x + 14, y + 15, 5, 4, '#fff0ad');
        break;
      case 'stockRack':
        p(x + 5, y + 6, 4, 24, '#68482f');
        p(x + w - 9, y + 6, 4, 24, '#68482f');
        p(x + 4, y + 8, w - 8, 4, '#b18450');
        p(x + 4, y + 22, w - 8, 4, '#a47546');
        p(x + 12, y + 12, 8, 8, '#b58b5d');
        p(x + 23, y + 12, 14, 8, '#8d6945');
        p(x + 40, y + 12, 12, 8, '#c29a67');
        break;
      case 'pegboard':
        p(x + 4, y + 4, w - 8, 19, '#755a42');
        p(x + 6, y + 6, w - 12, 13, '#b29a70');
        for (let i = 0; i < 4; i++) p(x + 12 + i * 11, y + 9, 2, 2, '#594434');
        p(x + 11, y + 12, 3, 9, '#667277');
        p(x + 23, y + 11, 3, 10, '#9c7650');
        p(x + 34, y + 11, 7, 3, '#78848a');
        p(x + 45, y + 12, 3, 8, '#9e6844');
        p(x + 8, y + 25, w - 16, 4, '#5c3e2b');
        break;
      case 'workbench':
        p(x + 5, y + 13, w - 10, 8, '#845a37');
        p(x + 5, y + 12, w - 10, 3, '#c1935b');
        p(x + 11, y + 21, 4, 9, '#543a29');
        p(x + w - 15, y + 21, 4, 9, '#543a29');
        p(x + 20, y + 8, 13, 4, '#e2d6b8');
        p(x + 39, y + 8, 5, 7, '#858b8b');
        p(x + 42, y + 5, 2, 9, '#d0a45f');
        p(x + 47, y + 8, 7, 4, '#9e6844');
        break;
      case 'sawhorse':
        p(x + 8, y + 9, w - 16, 5, '#bb8a53');
        p(x + 13, y + 14, 4, 15, '#775135');
        p(x + 18, y + 14, 4, 15, '#775135');
        p(x + w - 22, y + 14, 4, 15, '#775135');
        p(x + w - 17, y + 14, 4, 15, '#775135');
        p(x + 24, y + 7, 18, 3, '#d0a16a');
        break;
      case 'lumberRack':
        p(x + 6, y + 8, 4, 22, '#61432f');
        p(x + w - 10, y + 8, 4, 22, '#61432f');
        p(x + 9, y + 11, w - 18, 5, '#c28e55');
        p(x + 9, y + 18, w - 18, 5, '#a97647');
        p(x + 9, y + 25, w - 18, 4, '#d0a16a');
        break;
      case 'toolCabinet':
        p(x + 5, y + 9, w - 10, 20, '#55595d');
        p(x + 7, y + 7, w - 14, 4, '#a0a29a');
        p(x + 9, y + 14, w - 18, 3, '#8a8d8c');
        p(x + 9, y + 21, w - 18, 3, '#8a8d8c');
        p(x + w / 2 - 2, y + 15, 4, 2, '#d5b15e');
        p(x + w / 2 - 2, y + 22, 4, 2, '#d5b15e');
        break;
      case 'chapelShelf':
        p(x + 5, y + 9, w - 10, 18, '#514034');
        p(x + 7, y + 7, w - 14, 4, '#876748');
        p(x + 9, y + 15, w - 18, 2, '#bd9b6a');
        p(x + 12, y + 12, 5, 3, '#786757');
        p(x + 22, y + 12, 7, 3, '#84745c');
        p(x + 37, y + 12, 8, 3, '#665a4d');
        break;
      case 'candleStand':
        p(x + 8, y + 21, 17, 4, '#60452e');
        p(x + 15, y + 12, 4, 10, '#9b774d');
        p(x + 13, y + 8, 8, 6, '#d3c7a5');
        p(x + 15, y + 3, 4, 6, '#e7a750');
        p(x + 16, y + 4, 2, 3, '#fff0ad');
        break;
      case 'pew':
        p(x + 5, y + 11, w - 10, 11, '#5b3d2a');
        p(x + 7, y + 8, w - 14, 6, '#9a6b42');
        p(x + 10, y + 22, 4, 7, '#513829');
        p(x + w - 14, y + 22, 4, 7, '#513829');
        p(x + 8, y + 8, w - 16, 2, '#c0935a');
        break;
      case 'stainedGlass':
        p(x + 5, y + 4, 22, 24, '#514034');
        p(x + 8, y + 7, 16, 18, '#5c7d83');
        p(x + 9, y + 8, 6, 7, '#b27770');
        p(x + 17, y + 8, 5, 7, '#d3bb7b');
        p(x + 9, y + 17, 6, 6, '#819b75');
        p(x + 17, y + 17, 5, 6, '#a77678');
        p(x + 15, y + 7, 2, 18, '#4d4239');
        p(x + 8, y + 15, 16, 2, '#4d4239');
        break;
      case 'kneeler':
        p(x + 9, y + 15, w - 18, 8, '#76513a');
        p(x + 14, y + 9, w - 28, 7, '#a37a54');
        p(x + 12, y + 23, 4, 6, '#503829');
        p(x + w - 16, y + 23, 4, 6, '#503829');
        p(x + 16, y + 11, w - 32, 2, '#c69d6e');
        break;
      case 'caretakerDesk':
        p(x + 4, y + 14, 25, 8, '#684831');
        p(x + 6, y + 12, 21, 3, '#b18350');
        p(x + 7, y + 22, 3, 8, '#503728');
        p(x + 23, y + 22, 3, 8, '#503728');
        p(x + 11, y + 8, 9, 4, '#d2c2a0');
        p(x + 21, y + 8, 4, 5, '#85654b');
        break;
      case 'bellRope':
        p(x + 14, y + 3, 5, 4, '#8b6946');
        p(x + 16, y + 7, 2, 18, '#bd9b69');
        p(x + 12, y + 24, 10, 5, '#745138');
        p(x + 13, y + 25, 8, 2, '#c09359');
        break;
      case 'fallenBooks':
        p(x + 3, y + 23, 11, 2, '#302820');
        p(x + 5, y + 16, 12, 6, '#a8463a');
        p(x + 6, y + 17, 10, 2, '#d3aa68');
        p(x + 17, y + 20, 12, 6, '#48698a');
        p(x + 18, y + 21, 10, 2, '#a9b2a1');
        p(x + 22, y + 12, 7, 5, '#c99b43');
        break;
      case 'brokenShelf':
        p(x + 3, y + 8, w - 6, 4, '#573b2c');
        p(x + 5, y + 12, 3, 15, '#684831');
        p(x + w - 8, y + 12, 3, 14, '#684831');
        p(x + 6, y + 19, Math.max(6, w - 16), 3, '#a1794d');
        p(x + 10, y + 13, 5, 6, '#6d4b38');
        if (w > TILE) p(x + w - 20, y + 14, 7, 5, '#496283');
        p(x + w / 2 - 2, y + 20, 5, 3, '#302820');
        break;
      case 'readingBench':
        p(x + 6, y + 15, w - 12, 7, '#60412d');
        p(x + 8, y + 13, w - 16, 4, '#9a6b42');
        p(x + 11, y + 22, 4, 7, '#493226');
        p(x + w - 15, y + 22, 4, 7, '#493226');
        p(x + 17, y + 12, 9, 2, '#d5c7a6');
        break;
      case 'stool':
        p(x + 8, y + 16, 17, 6, '#a8794f');
        p(x + 10, y + 14, 13, 3, '#c0935a');
        p(x + 10, y + 22, 3, 7, '#513829');
        p(x + 20, y + 22, 3, 7, '#513829');
        break;
      case 'toolBoard':
        p(x + 4, y + 5, w - 8, 14, '#74563e');
        p(x + 6, y + 7, w - 12, 10, '#b0966d');
        p(x + 9, y + 9, 2, 2, '#4c3b31');
        p(x + 16, y + 8, 2, 2, '#4c3b31');
        p(x + 23, y + 9, 2, 2, '#4c3b31');
        p(x + 9, y + 12, 2, 7, '#78848a');
        p(x + 16, y + 11, 3, 8, '#9e6844');
        p(x + 23, y + 12, 3, 6, '#8d9390');
        p(x + 7, y + 22, w - 14, 4, '#593c2b');
        break;
      case 'workCrate':
        p(x + 4, y + 17, 24, 11, '#563b2c');
        p(x + 5, y + 15, 22, 4, '#a17146');
        p(x + 8, y + 19, 2, 8, '#c09359');
        p(x + 22, y + 19, 2, 8, '#c09359');
        p(x + 11, y + 21, 9, 2, '#3e3028');
        p(x + 14, y + 15, 5, 2, '#d0a16a');
        break;
      case 'brokenPew':
        p(x + 5, y + 12, w - 10, 8, '#553a2a');
        p(x + 7, y + 9, w - 14, 5, '#93643e');
        p(x + 9, y + 20, 4, 9, '#493226');
        p(x + w - 13, y + 20, 4, 8, '#493226');
        p(x + 15, y + 10, 8, 3, '#302820');
        p(x + 17, y + 8, 6, 3, '#a8794f');
        break;
      case 'wallWear':
        p(x + 8, y + 4, 2, 7, 'rgba(37,35,39,.56)');
        p(x + 9, y + 10, 7, 2, 'rgba(37,35,39,.52)');
        p(x + 15, y + 11, 2, 8, 'rgba(37,35,39,.48)');
        p(x + 17, y + 18, 6, 2, 'rgba(37,35,39,.46)');
        p(x + 7, y + 24, 4, 2, 'rgba(191,178,156,.22)');
        p(x + 22, y + 7, 3, 2, 'rgba(191,178,156,.18)');
        break;
    }
  }
}

/** A string that changes whenever the object needs redrawing. */
export function objectState(o: InteractiveObject, day: number, fireDay: number | undefined): string {
  if (o instanceof Door) return `${o.isOpen ? 'open' : 'closed'}-${o.stage}-${o.bracing > 0}`;
  if (o.metadata.constructionStarted === true && !o.built) {
    const progress = Number(o.metadata.buildProgress ?? 0) / Math.max(1, Number(o.metadata.requiredWork ?? 1));
    return `worksite-${Math.min(3, Math.floor(progress * 4))}`;
  }
  if (o.objectType === 'Damaged') return o.durability >= 100 ? 'fixed' : 'broken';
  if (o.objectType === 'ResourcePile') return Number(o.metadata.stock) > 0
    ? `full-${Number(o.metadata.remainingAmount ?? o.metadata.amount)}` : 'empty';
  if (o.objectType === 'SearchContainer') return o.metadata.searched ? 'opened' : 'closed';
  if (o.objectType === 'Garden')
    return `${String(o.metadata.cropId ?? 'empty')}-${String(o.metadata.growthDays ?? 0)}-${Number(o.metadata.wateredDay) === day ? 'watered' : 'dry'}`;
  if (o.objectType === 'Tree')
    return o.metadata.stumpRemoved === true ? 'removed' : o.metadata.cleared === true
      ? 'stump' : `${String(o.metadata.kind)}-${Math.ceil(Number(o.metadata.health) / Math.max(1, Number(o.metadata.maxHealth)) * 3)}`;
  if (o.objectType === 'ConstructionSite') return `${String(o.metadata.planId)}-${Math.floor(Number(o.metadata.progress ?? 0) / Math.max(1, Number(o.metadata.requiredWork)) * 4)}`;
  if (o.objectType === 'Fireplace') return fireDay === day ? 'lit' : 'cold';
  return o.metadata.lit ? 'lit' : 'base';
}

export function drawObject(o: InteractiveObject, state: string): HTMLCanvasElement {
  const w = o.size.width;
  const h = o.size.height;
  const [c, ctx] = canvas(w, h);
  const p = (x: number, y: number, pw: number, ph: number, color: string) =>
    paintShape(ctx, x, y, pw, ph, color);
  const box = (x: number, y: number, bw: number, bh: number, color: string) => {
    p(x, y, bw, bh, PALETTE.ink);
    p(x + 2, y + 2, bw - 4, bh - 4, color);
    p(x + 2, y + 2, Math.max(1, bw - 7), 2, 'rgba(244,220,174,.38)');
    p(x + bw - 4, y + 4, 2, Math.max(1, bh - 7), 'rgba(40,25,29,.28)');
  };

  if (o instanceof Door) {
    if (o.durability <= 0) { p(2, 4, 7, 20, '#6b4128'); p(22, 14, 9, 14, '#7b4c2f'); p(10, 24, 12, 4, '#6b4128'); }
    else if (o.isOpen) box(0, 0, 8, h, '#9a6038');
    else {
      box(0, 2, w, h - 4, '#9a6038');
      p(10, 4, 2, 24, '#74452a'); p(20, 4, 2, 24, '#74452a'); p(23, 15, 4, 4, '#e6c15a');
      if (o.stage !== 'intact') { p(6, 6, 2, 10, '#24130f'); p(8, 14, 2, 8, '#24130f'); }
      if (o.stage === 'heavily damaged') { p(16, 4, 3, 12, '#24130f'); p(13, 16, 6, 6, '#24130f'); p(25, 22, 4, 8, '#24130f'); }
      if (o.bracing > 0) { p(1, 8, w - 2, 4, '#c9a06a'); p(1, 21, w - 2, 4, '#c9a06a'); }
    }
    return c;
  }
  if (o.metadata.constructionStarted === true && !o.built) {
    const progress = Math.min(1, Math.max(0, Number(o.metadata.buildProgress ?? 0) /
      Math.max(1, Number(o.metadata.requiredWork ?? 1))));
    p(4, h - 5, w - 8, 2, '#27262c');
    p(5, h - 9, w - 10, 3, '#795337');
    p(7, h - 10, w - 14, 1, '#bd8b55');
    if (progress >= 0.2) {
      p(7, h - 17, 3, 7, '#805337');
      p(w - 10, h - 17, 3, 7, '#805337');
    }
    if (progress >= 0.45) p(7, h - 19, w - 14, 3, '#a77949');
    if (progress >= 0.7) {
      p(4, h - 22, w - 8, 3, '#bd8b55');
      p(6, h - 24, w - 12, 2, '#d1a26a');
    }
    p(4, 3, w - 8, 4, '#27262c');
    p(5, 4, Math.max(1, Math.floor((w - 10) * progress)), 2, '#d0b17c');
    return c;
  }
  if (o.objectType !== 'Tree' && o.objectType !== 'ConstructionSite') {
    p(3, h - 4, w - 6, 2, '#27262c');
    p(7, h - 2, w - 14, 1, 'rgba(20,16,24,.28)');
  }
  switch (o.objectType) {
    case 'Tree': {
      if (state === 'removed') break;
      if (state === 'stump') {
        p(4, 26, 24, 4, '#292a2d');
        p(7, 20, 18, 10, PALETTE.ink);
        p(9, 20, 14, 8, PALETTE.bark);
        p(10, 20, 12, 3, '#a8794f');
        p(12, 21, 8, 1, '#d0a16a');
        p(14, 23, 5, 2, '#63412e');
        p(16, 24, 2, 1, '#d1a372');
        break;
      }
      const kind = String(o.metadata.kind);
      const variation = noise(o.tile.x, o.tile.y);
      const leaf = kind === 'dead' ? '#76735f' : kind === 'young' ? PALETTE.leafLight : kind === 'large' ? '#2d4a35' : PALETTE.leaf;
      const leafLight = kind === 'dead' ? '#a39a7c' : kind === 'young' ? '#9db66c' : kind === 'large' ? '#507348' : '#6f914e';
      const shadow = kind === 'dead' ? '#514e49' : PALETTE.leafShadow;
      const damage = Math.max(0, 3 - Number(state.split('-').at(-1)));
      // Soft oval ground shade and an irregular crown establish volume without
      // changing the tree's collision footprint or its 32px tile scale.
      paintEllipse(ctx, 16, 29, 13, 3, '#27292c');
      paintShape(ctx, 13, 19, 7, 12, PALETTE.bark, 0.32);
      paintEllipse(ctx, 16, 16, 13, 12, shadow, PALETTE.ink);
      paintEllipse(ctx, 12, 14, 9, 11, leaf, PALETTE.ink);
      paintEllipse(ctx, 20, 14, 9, 10, leaf, PALETTE.ink);
      paintEllipse(ctx, 16, 10, 10, 10, leaf, PALETTE.ink);
      paintEllipse(ctx, 12, 9, 5, 5, leafLight, null);
      paintEllipse(ctx, 20, 9, 4, 4, leafLight, null);
      paintEllipse(ctx, 8, 15, 3, 3, kind === 'dead' ? '#9b9278' : '#5c814b', null);
      paintEllipse(ctx, 22, 17, 3, 3, shadow, null);
      paintEllipse(ctx, 13 + (variation > 0.5 ? 1 : 0), 7, 1.5, 1.2, '#bed082', null);
      paintEllipse(ctx, 19 - (variation > 0.5 ? 1 : 0), 6, 1.2, 1, '#aebd6b', null);
      if (variation > 0.74) paintEllipse(ctx, 23, 11, 1.3, 1.2, '#be6a55', null);
      if (kind === 'dead') {
        p(8, 8, 5, 3, '#a79a7d'); p(21, 14, 4, 3, '#9a927d');
        p(12, 12, 2, 5, '#867a62'); p(20, 8, 2, 3, '#a59a7d');
      }
      if (damage > 0) {
        p(14, 18, 4, 5, '#d5a56a');
        p(15, 18, 2, 2, '#f1d29b');
      }
      if (damage > 1) {
        p(15, 16, 3, 4, PALETTE.ink);
        p(16, 16, 1, 4, '#322722');
      }
      break;
    }
    case 'ConstructionSite': {
      const progress = Number(o.metadata.progress ?? 0) / Math.max(1, Number(o.metadata.requiredWork));
      const plan = String(o.metadata.planId);
      if (plan === 'sawmill' && progress >= 1) {
        p(2, h - 5, w - 4, 3, '#28282c');
        box(3, 10, w - 6, h - 12, '#806044');
        p(5, 7, w - 10, 5, '#aa7d4b'); p(7, 5, w - 14, 3, '#bc8d55');
        p(w / 2 - 5, 17, 10, 13, PALETTE.woodDark);
        p(7, 7, 6, 3, '#c89b5d'); p(w - 13, 7, 6, 3, '#c89b5d');
        p(10, 19, 3, 8, '#d4aa70'); p(w - 13, 19, 3, 8, '#d4aa70');
        p(w / 2 - 2, 10, 4, 2, '#e0bb79');
      } else if (plan === 'woodshed' && progress >= 1) {
        p(2, h - 5, w - 4, 3, '#28282c');
        box(4, 12, w - 8, h - 14, '#876142');
        p(6, 6, w - 12, 8, '#ae8150'); p(8, 7, w - 16, 2, '#d1a26a');
        p(w / 2 - 7, 18, 14, h - 21, PALETTE.woodDark);
        p(8, 20, 5, 7, '#a5774b'); p(14, 22, 5, 5, '#c18b51'); p(20, 19, 5, 8, '#8a5d39');
      } else if (plan === 'smokehouse' && progress >= 1) {
        p(2, h - 5, w - 4, 3, '#28282c');
        box(5, 17, w - 10, h - 22, '#765137');
        p(3, 14, w - 6, 5, '#a87343');
        p(7, 9, w - 14, 7, '#bd8b52'); p(10, 7, w - 20, 3, '#d0a265');
        p(w - 19, 3, 8, 11, '#665045'); p(w - 18, 1, 6, 3, '#a7774d');
        p(14, 21, 16, h - 26, '#4b3127'); p(16, 23, 12, h - 30, '#b2703e');
        p(w - 35, 22, 13, h - 27, '#50352b'); p(w - 33, 24, 9, h - 31, '#c08045');
        paintEllipse(ctx, w - 16, 0, 3, 2, 'rgba(220,220,205,.45)', null);
      } else if (progress < 0.25) {
        p(2, h - 5, w - 4, 3, '#28282c');
        p(3, h - 10, w - 6, 6, '#795337');
        p(4, h - 11, w - 8, 3, '#b28551');
        p(6, h - 15, w - 12, 3, '#d0b17c');
        p(8, h - 17, 3, 2, PALETTE.woodDark);
      } else if (progress < 0.7) {
        p(2, h - 5, w - 4, 3, '#28282c');
        p(3, h - 10, w - 6, 6, '#795337');
        p(5, 6, 5, h - 15, '#805337'); p(w - 10, 6, 5, h - 15, '#805337');
        p(5, 6, w - 10, 4, '#be925c');
        p(7, 8, 1, h - 18, '#d2a36a'); p(w - 7, 8, 1, h - 18, '#d2a36a');
        p(7, 17, w - 14, 3, '#a87546');
        p(w / 2 - 1, 20, 2, h - 23, PALETTE.woodDark);
      } else {
        p(2, h - 5, w - 4, 3, '#28282c');
        box(3, 10, w - 6, h - 12, '#806044');
        p(6, 5, w - 12, 8, '#a77c4d');
        p(5, 5, 4, h - 10, '#855a39'); p(w - 9, 5, 4, h - 10, '#855a39');
        p(6, 5, w - 12, 2, '#d1a26a');
        p(w / 2 - 6, 19, 12, h - 21, PALETTE.woodDark);
        p(w / 2 - 4, 21, 3, h - 25, '#9a6d43');
      }
      break;
    }
    case 'Stockpile':
      box(2, h - 10, w - 4, 8, '#765133');
      for (let i = 0; i < 4; i++) box(4 + i * Math.max(8, (w - 20) / 4), h - 21 - (i % 2) * 4, 18, 8, '#9b6a3c');
      break;
    case 'Bookshelf':
      box(0, 0, w, h, '#6d452c');
      for (let i = 4; i < w - 6; i += 5) {
        p(i, 4 + (i % 3), 4, 11, ['#a8463a', '#48698a', '#c99b43', '#5d7c4c'][i % 4]);
        p(i, 19 + (i % 2), 4, 10, ['#6b4a7d', '#c99b43', '#a8463a', '#48698a'][i % 4]);
      }
      p(2, 16, w - 4, 2, '#3f271a'); break;
    case 'ReadingDesk':
      box(0, 6, w, h - 8, '#8b5a37'); box(12, 9, 24, 16, '#f2e8cc'); p(23, 10, 2, 14, '#b9a97f'); box(46, 4, 10, 12, '#f4cf68'); p(50, 16, 2, 8, '#4a3427'); break;
    case 'Workbench':
      box(0, 4, w, h - 6, '#a06f43'); p(8, 10, 18, 5, '#aeb4bd'); p(24, 8, 4, 12, '#5b3a25'); p(48, 9, 4, 16, '#aeb4bd'); p(62, 16, 22, 6, '#d5aa70'); p(70, 8, 8, 6, '#b4432f'); break;
    case 'Guitar':
      p(15, 2, 4, 18, '#7b4c2f'); p(13, 4, 8, 4, '#d5aa70'); p(14, 17, 6, 7, '#a06f43'); p(11, 21, 12, 9, '#9b6540');
      p(17, 4, 1, 19, '#ead8ae'); p(14, 23, 6, 1, '#ead8ae'); break;
    case 'ChessTable':
      box(3, 5, w - 6, h - 9, '#805432'); p(8, 10, w - 16, 13, '#d9bf8e');
      for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++)
        if ((x + y) % 2 === 0) p(13 + x * 10, 11 + y * 6, 10, 6, '#7c5235');
      for (const [x, y, color] of [[19, 9, '#f4e7c5'], [51, 19, '#382c36'], [70, 9, '#f4e7c5']] as const) {
        p(x + 2, y, 4, 5, color); p(x, y + 4, 8, 4, color);
      }
      break;
    case 'DrawingDesk':
      box(0, 5, w, h - 8, '#8b5a37'); box(13, 8, 29, 17, '#f2e8cc');
      p(18, 18, 18, 2, '#527698'); p(24, 13, 3, 9, '#b7473d'); p(50, 10, 20, 5, '#d8b46b');
      p(50, 16, 3, 10, '#5b3a25'); break;
    case 'Garden':
      if (o.metadata.outdoor === true) {
        p(1, 1, w - 2, h - 2, '#60432c');
        p(4, 4, w - 8, h - 8, state.includes('watered') ? '#49362b' : '#755039');
        p(6, 6, w - 12, h - 12, state.includes('watered') ? '#59402e' : '#87603d');
        if (o.metadata.cropId) {
          const growth = Number(o.metadata.growthDays ?? 0);
          const sprout = growth === 0 ? '#71934b' : growth >= 2 ? '#a3bd5c' : '#86a94e';
          p(14, 14, 4, 9, '#49673d');
          p(9, 12, 8, 4, sprout);
          p(15, 10, 8, 5, sprout);
          if (state.startsWith('carrot') && growth >= 2) p(13, 19, 6, 5, '#e78d48');
          if (state.startsWith('beans') && growth >= 3) p(18, 16, 5, 5, '#86b959');
        } else {
          p(9, 15, 4, 5, '#71934b'); p(19, 9, 4, 5, '#71934b');
        }
        break;
      }
      box(2, 16, w - 4, h - 18, '#8a5234'); p(5, 13, w - 10, 5, '#5b3a25');
      if (o.metadata.cropId) {
        const growth = Number(o.metadata.growthDays ?? 0);
        p(8, 11, w - 16, 5, '#4b3427');
        p(17, Math.max(3, 11 - growth * 3), 4, 11 + growth * 3, '#527c48');
        p(12, Math.max(5, 14 - growth * 3), 10, 4, growth >= 2 ? '#73985a' : '#7d9654');
        if (growth >= 2) p(14, 8, 8, 4, '#d97962');
      } else {
        p(8, 5, 3, 10, '#527c48'); p(7, 4, 7, 3, '#73985a'); p(20, 7, 3, 9, '#527c48');
        p(17, 6, 7, 3, '#73985a'); p(12, 11, 3, 5, '#d97962');
      }
      break;
    case 'PlayingCards':
      p(4, 10, 22, 16, '#5b3a29'); p(5, 8, 21, 16, '#f4e7c5'); p(7, 6, 20, 16, '#fff6df');
      ctx.strokeStyle = '#b44347'; ctx.lineWidth = 2; ctx.strokeRect(10, 9, 13, 10);
      p(12, 12, 3, 3, '#b44347'); p(18, 14, 3, 3, '#48698a');
      p(8, 22, 3, 2, '#d8c9a5'); break;
    case 'SearchContainer':
      box(2, 9, w - 4, h - 11, state === 'opened' ? '#735b49' : '#9a7048');
      p(5, 12, w - 10, 3, '#4d382b');
      p(w / 2 - 3, 11, 6, 7, '#d1ae64');
      if (state === 'opened') {
        p(4, 5, w - 8, 5, '#8c6849');
        p(6, 6, w - 12, 2, '#cfac6e');
      } else {
        p(6, 3, w - 12, 6, '#b68b58');
        p(8, 4, w - 16, 2, '#d1ae64');
      }
      break;
    case 'Bed': {
      const owner = String(o.metadata.owner);
      box(1, 0, w - 2, h, '#7c5033'); p(4, 4, w - 8, 14, '#f4ecd8');
      p(4, 20, w - 8, h - 24, owner === 'mike' ? '#5f7f45' : owner === 'sarah' ? '#56789c' : '#c8843c');
      p(4, 20, w - 8, 4, '#efe3c6'); break;
    }
    case 'Kitchen':
      box(0, 0, w, h, '#6f737d'); for (const x of [8, 24, 44]) box(x, 5, 12, 12, '#33353d'); p(46, 8, 8, 6, '#e8893a'); box(6, 21, 30, 8, '#4d505a'); break;
    case 'StorageChest':
      box(1, 6, w - 2, h - 8, '#a5693a'); p(3, 15, w - 6, 3, '#4a3427'); p(13, 13, 6, 8, '#e6c15a'); break;
    case 'Fireplace':
      box(0, 0, w, h, '#8a7f76'); p(20, 8, w - 40, h - 10, '#2a1b1d');
      p(30, 24, w - 60, 5, '#6b4128');
      if (state === 'lit') { p(34, 14, 28, 12, '#e8702e'); p(40, 9, 16, 14, '#f7b844'); p(46, 15, 6, 8, '#fff0a8'); }
      break;
    case 'Damaged':
      if (o.id === 'window') {
        box(2, 2, w - 4, h - 6, '#9fc3d6'); p(15, 4, 2, h - 10, '#5d4032');
        if (state === 'broken') { p(7, 6, 2, 9, '#fff'); p(9, 14, 8, 2, '#fff'); p(20, 8, 7, 2, '#fff'); }
      } else if (o.id === 'loose_shelf') {
        const tilt = state === 'broken' ? 6 : 0;
        p(2, 12, 14, 5, '#7b4c2f'); p(16, 12 + tilt, 14, 5, '#7b4c2f'); p(5, 3, 5, 9, '#a8463a'); p(20, 5 + tilt, 6, 7, '#48698a');
      } else {
        box(8, 2, 16, 14, '#a06f43'); box(7, 15, 18, 7, '#b57d4c'); p(9, 22, 3, 9, '#5b3a25'); p(20, 22, 3, state === 'broken' ? 4 : 9, '#5b3a25');
      }
      break;
    case 'Torch':
      p(13, 10, 6, 22, '#5b4636'); box(8, 4, 16, 9, '#8d9199');
      if (state === 'lit') { p(10, 0, 12, 8, '#e8702e'); p(12, 0, 8, 6, '#f7b844'); p(14, 2, 4, 4, '#fff0a8'); }
      else p(13, 5, 6, 4, '#4b3f77');
      break;
    case 'ResourcePile': {
      const full = state.startsWith('full');
      if (o.metadata.item === 'crystal') {
        box(5, 22, 22, 9, '#5d5670');
        if (full) for (const [x, y, hh] of [[7, 10, 14], [14, 3, 21], [21, 12, 12]]) { box(x, y, 7, hh, '#b48cf0'); p(x + 2, y + 3, 2, hh - 7, '#efe0ff'); }
      } else if (['wood', 'log', 'branch', 'plank'].includes(String(o.metadata.item))) {
        const color = o.metadata.item === 'plank' ? '#c38a50' : o.metadata.item === 'branch' ? '#b07d50' : '#9b6a3c';
        for (let i = 0; i < (full ? (w > 32 ? 4 : 2) : 1); i++) box(2 + (w > 32 ? i * 13 : 0), 8 + (i % 2) * 10, 26, 9, color);
      }
      else if (o.metadata.item === 'iron_scrap') { box(5, 8, 22, 18, '#606b70'); if (full) p(9, 13, 12, 5, '#bbc1be'); }
      else if (o.id === 'forest_berries') { box(3, 6, 26, 24, '#456b3f'); if (full) for (const [x, y] of [[9, 11], [19, 14], [12, 21], [22, 23]]) p(x, y, 4, 4, '#d9495f'); }
      else if (o.metadata.item === 'stone') {
        const stones = full ? [[2, 15], [12, 7], [20, 17]] : [[9, 12]];
        for (const [sx, sy] of stones) {
          p(sx, sy + 3, 12, 8, PALETTE.ink);
          p(sx + 2, sy + 1, 8, 9, PALETTE.stoneShadow);
          p(sx + 4, sy, 6, 8, PALETTE.stone);
          p(sx + 5, sy + 1, 4, 2, PALETTE.stoneLight);
          p(sx + 2, sy + 5, 2, 3, '#66636e');
        }
      }
      else if (o.id === 'woodpile') for (let i = 0; i < (full ? 4 : 1); i++) box(4 + i * 13, 10 + (i % 2) * 8, 24, 8, '#9b6a3c');
      else if (o.id === 'rubble') {
        const pieces = full ? [[2, 19], [8, 12], [16, 18], [19, 10]] : [[10, 18], [16, 13]];
        for (const [sx, sy] of pieces) {
          p(sx, sy + 4, 9, 6, PALETTE.ink);
          p(sx + 1, sy + 2, 8, 5, PALETTE.stoneShadow);
          p(sx + 3, sy, 5, 5, PALETTE.stone);
          p(sx + 4, sy + 1, 3, 1, PALETTE.stoneLight);
        }
      }
      else if (o.id === 'bush') { box(3, 6, 26, 24, '#456b3f'); if (full) for (const [x, y] of [[9, 11], [19, 14], [12, 21], [22, 23]]) p(x, y, 4, 4, '#d9495f'); }
      else { box(6, 8, 20, 22, full ? '#e8dcc0' : '#8a7868'); p(12, 10, 2, 18, '#b9a97f'); p(19, 10, 2, 18, '#b9a97f'); }
      break;
    }
    default:
      if (o.id === 'sofa') { box(0, 0, w, h, '#7d4a52'); box(8, 8, 39, h - 10, '#96606a'); box(49, 8, 39, h - 10, '#96606a'); }
      else if (o.id === 'table') { box(2, 3, w - 4, h - 8, '#9a6a40'); box(18, 9, 10, 10, '#efe3c6'); box(60, 11, 10, 10, '#efe3c6'); p(42, 8, 8, 10, '#56789c'); }
      else { p(14, 2, 4, 28, '#5b3a25'); p(8, 5, 16, 3, '#5b3a25'); box(6, 8, 10, 16, '#56789c'); }
  }
  return c;
}
