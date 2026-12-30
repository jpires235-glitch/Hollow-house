import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { findPath } from '../ai/Pathfinding';
import { buildGrid } from '../world/TileMap';
import { run } from './helpers';

describe('tasks', () => {
  it('assigns, and explains refusals', () => {
    const g = new GameState();
    expect(g.assign('mike', 'REPAIR', 'front_door')).toBeNull();
    expect(g.tasks.activeFor('mike')?.status).toBe('ASSIGNED');
    expect(g.assign('sarah', 'REPAIR', 'broken_chair')).toMatch(/needs respect 40/);
    expect(g.assign('mike', 'RESEARCH', 'reading_desk')).toMatch(/needs respect 40/);
    expect(g.assign('mike', 'REPAIR', 'sofa')).toMatch(/nothing to do/);
  });
  it('makes the survivor walk there, repair and complete', () => {
    const g = new GameState();
    g.assign('mike', 'REPAIR', 'broken_chair');
    const task = g.tasks.activeFor('mike')!;
    run(g, 0.5);
    expect(g.survivor('mike').state).toBe('WALKING');
    expect(task.progress).toBe(0);
    run(g, 40);
    expect(task.status).toBe('COMPLETED');
    expect(g.registry.get('broken_chair')!.durability).toBe(100);
    expect(g.survivor('mike').data.respect).toBe(18);
    expect(g.survivor('mike').data.skillProgress.construction).toBe(25);
  });
  it('keeps a guard steady when no ghost is about', () => {
    const g = new GameState();
    g.survivor('mike').data.respect = 60;
    expect(g.assign('mike', 'DEFEND', 'front_door')).toBeNull();
    run(g, 15);
    expect(g.survivor('mike').state).toBe('IDLE');
  });
  it('can pause, resume and cancel', () => {
    const g = new GameState();
    g.assign('mike', 'REPAIR', 'front_door');
    const id = g.tasks.activeFor('mike')!.id;
    g.tasks.pauseTask(id);
    expect(g.tasks.get(id)!.status).toBe('PAUSED');
    g.tasks.resumeTask(id);
    expect(g.tasks.get(id)!.status).toBe('ASSIGNED');
    g.cancelTask('mike');
    expect(g.tasks.activeFor('mike')).toBeNull();
  });
});

describe('navigation and schedules', () => {
  it('paths around walls', () => {
    const grid = buildGrid();
    const path = findPath({ x: 2, y: 2 }, { x: 15, y: 2 }, grid);
    expect(path.length).toBeGreaterThan(13);
    expect(path.every((p) => grid.isWalkable(p.x, p.y))).toBe(true);
    expect(findPath({ x: 2, y: 2 }, { x: 0, y: 0 }, grid)).toEqual([]);
  });
  it('keeps every doorway clear on both sides', () => {
    const { grid } = new GameState();
    const gaps: [number, number, 'x' | 'y'][] = [
      [10, 3, 'x'], [10, 4, 'x'], [20, 3, 'x'], [10, 11, 'x'], [10, 12, 'x'], [20, 11, 'x'], [20, 12, 'x'],
      [4, 7, 'y'], [5, 7, 'y'], [14, 7, 'y'], [15, 7, 'y'], [24, 7, 'y'],
    ];
    for (const [x, y, axis] of gaps)
      for (const d of [-1, 0, 1])
        expect(grid.isWalkable(axis === 'x' ? x + d : x, axis === 'y' ? y + d : y), `${x},${y} ${d}`).toBe(true);
  });
  it('lets both survivors reach every scheduled place', () => {
    const g = new GameState();
    for (const s of g.survivors)
      for (const entry of s.data.schedule) {
        g.clock.currentMinute = entry.startMinute + 1;
        s.data.hunger = 80; s.data.energy = 80;
        g.decide(s);
        for (let i = 0; i < 60 * 30 && !s.arrived; i++) { g.clock.currentMinute = entry.startMinute + 1; g.step(1 / 60); }
        expect(s.arrived, `${s.id} ${entry.activity}`).toBe(true);
      }
  });
});
