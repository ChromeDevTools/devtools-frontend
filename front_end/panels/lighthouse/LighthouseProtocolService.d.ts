import type * as Platform from '../../core/platform/platform.js';
import * as ProtocolClient from '../../core/protocol_client/protocol_client.js';
import type * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
export interface LighthouseRun {
    inspectedURL: Platform.DevToolsPath.UrlString;
    categoryIDs: string[];
    flags: {
        formFactor: (string | undefined);
        mode: string;
    };
    isAIControlled?: boolean;
}
export declare class CancelledError extends Error {
    constructor();
}
/**
 * ProtocolService manages a connection between the frontend (Lighthouse panel) and the Lighthouse worker.
 */
export declare class ProtocolService implements ProtocolClient.CDPConnection.CDPConnectionObserver {
    #private;
    attach(inspectedURL: Platform.DevToolsPath.UrlString): Promise<void>;
    /**
     * Used downstream in Lighthouse's CI (pptr-run-devtools.js, see
     * https://github.com/GoogleChrome/lighthouse/blob/main/.github/workflows/devtools.yml)
     * to pass a custom Lighthouse config to the worker. Must not be deleted.
     */
    setConfigForTesting(config: object): void;
    getLocales(): readonly string[];
    startTimespan(currentLighthouseRun: LighthouseRun): Promise<void>;
    collectLighthouseResults(currentLighthouseRun: LighthouseRun): Promise<LighthouseModel.ReporterTypes.RunnerResult>;
    detach(): Promise<void>;
    registerStatusCallback(callback: (arg0: string) => void): void;
    onEvent<T extends ProtocolClient.CDPConnection.Event>(event: ProtocolClient.CDPConnection.CDPEvent<T>): void;
    onDisconnect(): void;
    ensureWorkerExists(): Promise<Worker>;
}
