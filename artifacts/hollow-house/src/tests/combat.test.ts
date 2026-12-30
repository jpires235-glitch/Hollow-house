import { describe, expect, it } from 'vitest';
import { FIRST_GHOST_SECONDS } from '../config/Constants';
import { GameState } from '../core/GameState';
import { tileCenter } from '../ai/Steering';
import { isInFront } from '../simulation/CombatManager';
import { doorStage } from '../world/Door';
import { run } from './helpers';

describe('combat and the door', () => {
  it('only hits what is in front', () => {
    const at = { x: 100, y: 100 };
    expect(isInFront(at, 'up', { x: 100, y: 70 })).toBe(true);
    expect(isInFront(at, 'down', { x: 100, y: 70 })).toBe(false);
    expect(isInFront(at, 'up', { x: 100, y: 20 })).toBe(false);
  });
  it('damages, repairs and reinforces the door', () => {
    const g = new GameState();
    g.door.durability = 100;
    g.door.damage(31);
    expect(g.door.stage).toBe('damaged');
    g.door.repair(10);
    expect(g.door.durability).toBe(79);
    g.door.reinforce(20, 40);
    g.door.damage(25);
    expect(g.door.durability).toBe(74);
    g.door.damage(200);
    expect(g.door.isBlocking).toBe(false);
    expect([100, 69, 39, 0].map(doorStage)).toEqual(['intact', 'damaged', 'heavily damaged', 'broken']);
  });
  it('interrupts routines for the first ghost, breaks in if ignored, then routines resume', () => {
    const g = new GameState();
    g.assign('sarah', 'RESEARCH', 'reading_desk');
    run(g, FIRST_GHOST_SECONDS - 1);
    expect(g.ghost).toBeNull();
    run(g, 1.2);
    expect(g.ghost).not.toBeNull();
    expect(g.survivors.map((s) => s.state)).toEqual(['INTERRUPTED', 'INTERRUPTED']);
    run(g, 2);
    expect(['DEFENDING', 'REPAIRING', 'WALKING']).toContain(g.survivor('mike').state);
    expect(g.survivor('sarah').action.id).toBe('flee');
    g.player.position = tileCenter({ x: 2, y: 2 });
    let broke = false;
    g.bus.on('DoorBrokenEvent', () => (broke = true));
    g.resources.player.items.wood = 0;
    run(g, 90);
    expect(broke).toBe(true);
    run(g, 100);
    expect(g.ghost).toBeNull();
    expect(g.events.current?.phase).toBe('resolved');
    run(g, 3);
    for (const s of g.survivors) expect(s.action.id).not.toMatch(/flee|defend|brace/);
    expect(g.survivor('sarah').action.id).toMatch(/task|socialize|eat|sleep|research|nap/);
  });
  it('offers the door, not the person beside it, during an attack', () => {
    const g = new GameState();
    g.player.position = tileCenter({ x: 24, y: 14 });
    g.survivor('mike').position = tileCenter({ x: 24, y: 14 });
    expect(g.nearbyInteraction()?.label).toBe('Talk to Mike');
    g.startAttack();
    expect(g.nearbyInteraction()?.label).toBe('Front door');
  });
  it('lets the player defeat a ghost', () => {
    const g = new GameState();
    g.startAttack();
    for (let i = 0; i < 10 && g.ghost; i++) {
      g.player.position = { x: g.ghost.position.x, y: g.ghost.position.y + 30 };
      g.player.facing = 'up';
      g.player.attackCooldown = 0;
      g.player.stamina = 100;
      g.door.setOpen(true);
      g.playerAttack();
    }
    expect(g.ghost).toBeNull();
    expect(g.resources.player.count('essence')).toBe(1);
  });
});
