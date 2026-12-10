import '../../ui/legacy/legacy.js';
import type * as Protocol from '../../generated/protocol.js';
import * as UI from '../../ui/legacy/legacy.js';
export declare class PlayerMessagesView extends UI.Widget.VBox {
    #private;
    constructor();
    performUpdate(): void;
    regenerateMessageDisplayCss(hiddenLevels: string[]): void;
    addMessage(message: Protocol.Media.PlayerMessage): void;
    addError(error: Protocol.Media.PlayerError): void;
}
