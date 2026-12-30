import {
  ALL_ACTOR_SPRITES,
  ANIMATIONS,
  FACINGS,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  FRAMES,
  SPRITE_SHEET_COLUMNS,
  SPRITE_SHEET_ROWS,
  createCharacterSheet,
  spriteFrameIndex,
} from '../render/SpriteFactory';
import './SpritePreview.css';

function readableName(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function inspectEmptyFrames(sheet: HTMLCanvasElement): number[] {
  const context = sheet.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Could not inspect the generated actor atlas.');

  const pixels = context.getImageData(0, 0, sheet.width, sheet.height).data;
  const empty: number[] = [];
  for (let row = 0; row < SPRITE_SHEET_ROWS; row++) {
    for (let column = 0; column < SPRITE_SHEET_COLUMNS; column++) {
      let hasVisiblePixel = false;
      for (let y = 0; y < FRAME_HEIGHT && !hasVisiblePixel; y++) {
        for (let x = 0; x < FRAME_WIDTH; x++) {
          const pixelOffset = ((row * FRAME_HEIGHT + y) * sheet.width + column * FRAME_WIDTH + x) * 4;
          if (pixels[pixelOffset + 3] !== 0) {
            hasVisiblePixel = true;
            break;
          }
        }
      }
      if (!hasVisiblePixel) empty.push(row * SPRITE_SHEET_COLUMNS + column);
    }
  }
  return empty;
}

function makeFrameCell(sheetUrl: string, sprite: string, animation: string, facing: string, frame: number): HTMLTableCellElement {
  const cell = document.createElement('td');
  const frameIndex = spriteFrameIndex(animation as (typeof ANIMATIONS)[number], facing as (typeof FACINGS)[number], frame);
  const row = Math.floor(frameIndex / SPRITE_SHEET_COLUMNS);
  const column = frameIndex % SPRITE_SHEET_COLUMNS;
  const preview = document.createElement('div');
  preview.className = 'sprite-preview-cell';
  preview.setAttribute(
    'aria-label',
    `${readableName(sprite)}, ${animation}, facing ${facing}, frame ${frame + 1}, ${FRAME_WIDTH} by ${FRAME_HEIGHT} pixels`,
  );
  preview.title = preview.getAttribute('aria-label') ?? '';

  const image = document.createElement('div');
  image.className = 'sprite-preview-image';
  image.style.backgroundImage = `url("${sheetUrl}")`;
  image.style.backgroundPosition = `-${column * FRAME_WIDTH}px -${row * FRAME_HEIGHT}px`;
  preview.append(image);

  const frameLabel = document.createElement('span');
  frameLabel.className = 'sprite-preview-frame-label';
  frameLabel.textContent = `F${frame + 1}`;
  preview.append(frameLabel);
  cell.append(preview);
  return cell;
}

function renderActorGrid(root: HTMLElement, sprite: string): void {
  const sheet = createCharacterSheet(sprite);
  const emptyFrames = inspectEmptyFrames(sheet);
  const sheetUrl = sheet.toDataURL('image/png');

  const status = root.querySelector<HTMLElement>('[data-preview-status]');
  if (status) {
    status.classList.toggle('has-empty-frames', emptyFrames.length > 0);
    status.textContent = emptyFrames.length
      ? `${emptyFrames.length} empty frame${emptyFrames.length === 1 ? '' : 's'} detected. Check the cells marked EMPTY.`
      : `All ${SPRITE_SHEET_ROWS * SPRITE_SHEET_COLUMNS} frames are drawn · 1× world scale · ${FRAME_WIDTH} × ${FRAME_HEIGHT} px per frame`;
  }

  const body = root.querySelector<HTMLTableSectionElement>('[data-preview-rows]');
  if (!body) throw new Error('Sprite preview table is missing its frame rows.');
  body.replaceChildren();

  for (const animation of ANIMATIONS) {
    const row = document.createElement('tr');
    const label = document.createElement('th');
    label.scope = 'row';
    label.className = 'sprite-preview-action';
    label.textContent = readableName(animation);
    row.append(label);

    for (const facing of FACINGS) {
      for (let frame = 0; frame < FRAMES; frame++) {
        const cell = makeFrameCell(sheetUrl, sprite, animation, facing, frame);
        const frameIndex = spriteFrameIndex(animation, facing, frame);
        if (emptyFrames.includes(frameIndex)) {
          cell.classList.add('is-empty');
          cell.querySelector('.sprite-preview-cell')?.append(Object.assign(document.createElement('strong'), {
            className: 'sprite-preview-empty-label',
            textContent: 'EMPTY',
          }));
        }
        row.append(cell);
      }
    }
    body.append(row);
  }
}

export function mountSpritePreview(): void {
  const stage = document.getElementById('stage');
  if (!stage) throw new Error('Could not find the game stage for the sprite preview.');

  const root = document.createElement('main');
  root.className = 'sprite-preview-root';
  root.innerHTML = `
    <header class="sprite-preview-header">
      <div>
        <p class="sprite-preview-eyebrow">Hollow House · Development Tool</p>
        <h1>Actor Atlas Preview</h1>
        <p class="sprite-preview-intro">Inspect every action, direction, and frame at its original world size.</p>
      </div>
      <label class="sprite-preview-actor-label">
        Actor
        <select data-preview-actor aria-label="Choose an actor"></select>
      </label>
    </header>
    <section class="sprite-preview-status" data-preview-status aria-live="polite"></section>
    <div class="sprite-preview-legend" aria-hidden="true">
      ${FACINGS.map((facing) => `<span><i class="facing-swatch ${facing}"></i>${readableName(facing)}</span>`).join('')}
      <span class="sprite-preview-scale">Each tile is ${FRAME_WIDTH} × ${FRAME_HEIGHT} px at 1×</span>
    </div>
    <div class="sprite-preview-table-wrap">
      <table class="sprite-preview-table">
        <thead>
          <tr>
            <th class="sprite-preview-action-heading" rowspan="2" scope="col">Action</th>
            ${FACINGS.map((facing) => `<th class="sprite-preview-direction ${facing}" colspan="${FRAMES}" scope="colgroup">${readableName(facing)}</th>`).join('')}
          </tr>
          <tr>
            ${FACINGS.map(() => Array.from({ length: FRAMES }, (_, frame) => `<th class="sprite-preview-frame-heading" scope="col">F${frame + 1}</th>`).join('')).join('')}
          </tr>
        </thead>
        <tbody data-preview-rows></tbody>
      </table>
    </div>
  `;

  const actorSelect = root.querySelector<HTMLSelectElement>('[data-preview-actor]');
  if (!actorSelect) throw new Error('Sprite preview actor selector is missing.');
  for (const sprite of ALL_ACTOR_SPRITES) {
    const option = document.createElement('option');
    option.value = sprite;
    option.textContent = readableName(sprite);
    actorSelect.append(option);
  }
  const requestedSprite = new URLSearchParams(window.location.search).get('actor');
  if (requestedSprite && ALL_ACTOR_SPRITES.some((sprite) => sprite === requestedSprite)) {
    actorSelect.value = requestedSprite;
  }
  actorSelect.addEventListener('change', () => renderActorGrid(root, actorSelect.value));

  stage.replaceChildren(root);
  document.title = 'Actor Atlas Preview · Hollow House';
  renderActorGrid(root, actorSelect.value);
}
