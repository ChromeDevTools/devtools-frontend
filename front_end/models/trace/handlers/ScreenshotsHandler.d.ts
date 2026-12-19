import * as Types from '../types/types.js';
import type { HandlerName } from './types.js';
export interface DecodedImageBitmap {
    readonly width: number;
    readonly height: number;
    close(): void;
}
export declare function reset(): void;
export declare function handleEvent(event: Types.Events.Event): void;
export declare function finalize(): Promise<void>;
/**
 * Returns the decoded `ImageBitmap` for an AV1 video screenshot event, or
 * `null` if decoding failed or WebCodecs decoding is unavailable.
 */
export declare function screenshotImageBitmap(event: Types.Events.VideoScreenshot): Promise<DecodedImageBitmap | null>;
/** Returns a JPEG `data:` URI for legacy or modern JPEG screenshot events. */
export declare function screenshotImageDataUri(event: Types.Events.LegacySyntheticScreenshot | Types.Events.Screenshot): string;
export interface Data {
    legacySyntheticScreenshots: Types.Events.LegacySyntheticScreenshot[] | null;
    screenshots: Array<Types.Events.Screenshot | Types.Events.VideoScreenshot> | null;
}
export declare function data(): Data;
export declare function deps(): HandlerName[];
