import '../../ui/kit/kit.js';
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
import * as UI from '../../ui/legacy/legacy.js';
import { ConsoleViewMessage } from './ConsoleViewMessage.js';
declare const enum State {
    NO_MODEL = "no-model",
    DOWNLOADING = "downloading",
    READY = "ready",
    GENERATING = "generating",// Before receiving first chunk
    PARTIAL_TEASER = "partial-teaser",// After receiving first chunk
    TEASER = "teaser",
    ERROR = "error"
}
interface ViewInput {
    onTellMeMoreClick: (event: Event) => void;
    uuid: string;
    headerText: string;
    mainText: string;
    isInactive: boolean;
    dontShowChanged: (e: Event) => void;
    hasTellMeMoreButton: boolean;
    isSlowGeneration: boolean;
    onDownloadModelClick: (event: Event) => void;
    downloadProgress: number | null;
    state: State;
    isForWarning: boolean;
}
interface ViewOutput {
    showTooltip?: () => void;
}
export declare const DEFAULT_VIEW: (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export type View = typeof DEFAULT_VIEW;
export interface ConsoleInsightTeaserContext {
    isForWarning: boolean;
    getHeaderText: () => string;
    buildPrompt: () => Promise<{
        prompt: string;
    }>;
    executeAction: () => void;
}
export declare class ConsoleInsightTeaser extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: View, builtInAi?: AiAssistanceModel.BuiltInAi.BuiltInAi);
    constructor(uuid: string, consoleViewMessage: ConsoleViewMessage, element?: HTMLElement, view?: View, builtInAi?: AiAssistanceModel.BuiltInAi.BuiltInAi);
    get uuid(): string;
    set uuid(uuid: string);
    get consoleViewMessage(): ConsoleViewMessage | undefined;
    set consoleViewMessage(consoleViewMessage: ConsoleViewMessage | undefined);
    get teaserContext(): ConsoleInsightTeaserContext | undefined;
    set teaserContext(context: ConsoleInsightTeaserContext | undefined);
    get inactive(): boolean;
    set inactive(isInactive: boolean);
    maybeGenerateTeaser(): void;
    abortTeaserGeneration(): {
        okToRemove: boolean;
    };
    setInactive(isInactive: boolean): void;
    performUpdate(): Promise<void> | void;
    wasShown(): void;
    willHide(): void;
}
export {};
