import type { InteractiveObject } from '../entities/InteractiveObject';
import type { ResourceManager } from './ResourceManager';

export type SoilStage = 'empty' | 'planted' | 'growing' | 'ready';
export interface CropDefinition { id: string; name: string; daysToGrow: number; foodYield: number }
export const CROPS: CropDefinition[] = [
  { id: 'carrot', name: 'Carrots', daysToGrow: 2, foodYield: 4 },
  { id: 'beans', name: 'Beans', daysToGrow: 3, foodYield: 5 },
];

export type FarmWork = 'planted' | 'watered' | 'harvested';

/** Day-based crops are stored on their persistent plot objects. */
export class FarmingManager {
  isOutdoorPlot(plot: InteractiveObject): boolean {
    return plot.objectType === 'Garden' && plot.metadata.outdoor === true;
  }

  canWork(plot: InteractiveObject, day: number, resources: ResourceManager): boolean {
    if (!this.isOutdoorPlot(plot) || !plot.built) return false;
    if (this.stage(plot) === 'ready') return true;
    if (typeof plot.metadata.cropId === 'string')
      return Number(plot.metadata.wateredDay) !== day;
    return resources.shared('seeds') > 0;
  }

  /** Plants a starter crop, waters a growing crop, or harvests a ready one. */
  work(plot: InteractiveObject, day: number, resources: ResourceManager): FarmWork | null {
    if (!this.isOutdoorPlot(plot) || !plot.built) return null;
    if (this.stage(plot) === 'ready')
      return this.harvest(plot, resources) > 0 ? 'harvested' : null;
    if (typeof plot.metadata.cropId === 'string')
      return this.water(plot, day) ? 'watered' : null;
    if (!this.plant(plot, 'carrot', resources)) return null;
    this.water(plot, day);
    return 'planted';
  }

  plant(plot: InteractiveObject, cropId: string, resources: ResourceManager): boolean {
    if (plot.objectType !== 'Garden' || !plot.built || plot.metadata.cropId || !CROPS.some((crop) => crop.id === cropId)) return false;
    if (!resources.takeShared('seeds')) return false;
    plot.metadata.cropId = cropId;
    plot.metadata.growthDays = 0;
    plot.metadata.wateredDay = -1;
    return true;
  }

  water(plot: InteractiveObject, day: number): boolean {
    if (plot.objectType !== 'Garden' || !plot.built || typeof plot.metadata.cropId !== 'string' ||
      this.stage(plot) === 'ready' || Number(plot.metadata.wateredDay) === day) return false;
    plot.metadata.wateredDay = day;
    return true;
  }

  advanceDay(previousDay: number, objects: InteractiveObject[]): void {
    for (const plot of objects) {
      if (plot.objectType !== 'Garden' || typeof plot.metadata.cropId !== 'string') continue;
      if (Number(plot.metadata.wateredDay) === previousDay) {
        plot.metadata.growthDays = Number(plot.metadata.growthDays ?? 0) + 1;
      }
      plot.metadata.wateredDay = -1;
    }
  }

  harvest(plot: InteractiveObject, resources: ResourceManager): number {
    const crop = CROPS.find((entry) => entry.id === plot.metadata.cropId);
    if (plot.objectType !== 'Garden' || !plot.built || !crop || this.stage(plot) !== 'ready') return 0;
    const added = resources.storage.add('food', crop.foodYield);
    resources.player.add('food', crop.foodYield - added);
    delete plot.metadata.cropId;
    delete plot.metadata.growthDays;
    delete plot.metadata.wateredDay;
    return crop.foodYield;
  }

  stage(plot: InteractiveObject): SoilStage {
    const crop = CROPS.find((entry) => entry.id === plot.metadata.cropId);
    if (!crop) return 'empty';
    const days = Number(plot.metadata.growthDays ?? 0);
    if (days >= crop.daysToGrow) return 'ready';
    return days > 0 ? 'growing' : 'planted';
  }

  cropName(plot: InteractiveObject): string {
    return CROPS.find((crop) => crop.id === plot.metadata.cropId)?.name ?? 'Empty garden';
  }
}
