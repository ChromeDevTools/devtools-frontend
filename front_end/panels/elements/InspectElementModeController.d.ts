import * as SDK from '../../core/sdk/sdk.js';
import * as UI from '../../ui/legacy/legacy.js';
export declare class InspectElementModeController implements SDK.TargetManager.SDKModelObserver<SDK.OverlayModel.OverlayModel>, Disposable {
    #private;
    constructor();
    [Symbol.dispose](): void;
    static instance({ forceNew }?: {
        forceNew: boolean;
    }): InspectElementModeController;
    modelAdded(overlayModel: SDK.OverlayModel.OverlayModel): void;
    modelRemoved(_overlayModel: SDK.OverlayModel.OverlayModel): void;
    toggleInspectMode(): void;
    captureScreenshotMode(): void;
}
export declare class ToggleSearchActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(_context: UI.Context.Context, actionId: string): boolean;
}
