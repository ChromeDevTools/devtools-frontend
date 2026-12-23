import * as Common from '../../core/common/common.js';
import type { Loggable } from './Loggable.js';
interface ProcessingScheduler {
    schedule(process: () => Promise<void>): Promise<void>;
}
export declare function processingInterval(now?: number): number;
export declare let keyboardLogThrottler: Common.Throttler.Throttler;
export declare let clickLogThrottler: Common.Throttler.Throttler;
export declare let resizeLogThrottler: Common.Throttler.Throttler;
export declare function isLogging(): boolean;
export declare function enableLogging(): void;
/**
 * Records a user interaction (click, keydown or change). Shortly after one, impressions are processed
 * more often, see processingInterval().
 */
export declare function recordInteraction(): void;
export declare function startLogging(options?: {
    processingThrottler?: ProcessingScheduler;
    keyboardLogThrottler?: Common.Throttler.Throttler;
    hoverLogThrottler?: Common.Throttler.Throttler;
    dragLogThrottler?: Common.Throttler.Throttler;
    clickLogThrottler?: Common.Throttler.Throttler;
    resizeLogThrottler?: Common.Throttler.Throttler;
}): Promise<void>;
export declare function addDocument(document: Document): Promise<void>;
export declare function stopLogging(): Promise<void>;
export declare function flushPendingNonDomLoggable(loggable: Loggable): Promise<void> | null;
export declare function scheduleProcessing(): void;
export declare function process(forceDomScan?: boolean): Promise<void>;
export {};
