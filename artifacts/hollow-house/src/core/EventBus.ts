import type { Hobby } from './types';

export interface GameEvents {
  GhostApproachingEvent: { ghostId: string };
  DoorDamagedEvent: { doorId: string; health: number };
  DoorBrokenEvent: { doorId: string };
  SurvivorHungryEvent: { survivorId: string };
  TaskAssignedEvent: { taskId: string; survivorId: string };
  TaskCompletedEvent: { taskId: string; survivorId: string };
  ResearchCompletedEvent: { bookId: string };
  SurvivorInjuredEvent: { survivorId: string; health: number };
  TorchRestoredEvent: { torchId: string };
  DayStartedEvent: { day: number };
  NightStartedEvent: { day: number };
  GhostAttackResolvedEvent: { defeated: boolean; survivorIds: string[] };
  RuinExpeditionResolvedEvent: {
    ruinId: string;
    survivorIds: string[];
    outcome: 'success' | 'failure' | 'interrupted';
  };
  BoredomIncreased: { survivorId: string; amount: number; boredom: number };
  BoredomReduced: { survivorId: string; amount: number; boredom: number; hobby: Hobby };
  EntertainmentStarted: { survivorId: string; objectId: string; hobby: Hobby; partnerId: string | null };
  EntertainmentCompleted: { survivorId: string; objectId: string; hobby: Hobby; partnerId: string | null };
  SocialActivityStarted: { objectId: string; survivorIds: string[]; hobby: Hobby };
  PersonalRequestCreated: { survivorId: string; requestId: string; text: string };
  TreeFelledEvent: { treeId: string; logs: number; branches: number };
  StumpRemovedEvent: { treeId: string };
  ConstructionStartedEvent: { siteId: string; planId: string };
  BuildingCompletedEvent: { siteId: string; planId: string };
  ResourcesProcessedEvent: { stationId: string; input: string; inputAmount: number; output: string; outputAmount: number };
  MessageEvent: { text: string; tone: 'info' | 'good' | 'alert' };
}

type Handler<K extends keyof GameEvents> = (payload: GameEvents[K]) => void;

export class EventBus {
  private handlers: { [K in keyof GameEvents]?: Handler<K>[] } = {};

  on<K extends keyof GameEvents>(type: K, handler: Handler<K>): () => void {
    const list = (this.handlers[type] ??= [] as never) as Handler<K>[];
    list.push(handler);
    return () => {
      const i = list.indexOf(handler);
      if (i >= 0) list.splice(i, 1);
    };
  }
  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    for (const h of [...((this.handlers[type] ?? []) as Handler<K>[])]) h(payload);
  }
}
