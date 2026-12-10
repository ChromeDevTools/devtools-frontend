import type { PlayerEvent } from './MediaModel.js';
import { TickingFlameChart } from './TickingFlameChart.js';
export declare class PlayerEventsTimeline extends TickingFlameChart {
    #private;
    constructor();
    onEvent(event: PlayerEvent): void;
}
