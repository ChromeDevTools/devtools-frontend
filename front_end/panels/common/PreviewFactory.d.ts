import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as UI from '../../ui/legacy/legacy.js';
export declare class PreviewFactory {
    static createPreview(provider: TextUtils.ContentProvider.ContentProvider, mimeType: string): Promise<UI.Widget.AnyWidget | null>;
}
