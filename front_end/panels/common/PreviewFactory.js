// Copyright 2017 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import * as UI from '../../ui/legacy/legacy.js';
const UIStrings = {
    /**
     * @description Text shown in the empty widget when data fails to load in the preview factory of the Sources panel.
     */
    failedToLoadData: 'Failed to load data',
    /**
     * @description Text shown in the empty widget when there is no content to preview in the preview factory of the Sources panel.
     */
    nothingToPreview: 'Nothing to preview',
};
const str_ = i18n.i18n.registerUIStrings('panels/common/PreviewFactory.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export class PreviewFactory {
    static async createPreview(provider, mimeType) {
        let resourceType = Common.ResourceType.ResourceType.fromMimeType(mimeType);
        if (resourceType === Common.ResourceType.resourceTypes.Other) {
            resourceType = provider.contentType();
        }
        switch (resourceType) {
            case Common.ResourceType.resourceTypes.Image:
                return new SourceFrame.ImageView.ImageView(mimeType, provider);
            case Common.ResourceType.resourceTypes.Font:
                return new SourceFrame.FontView.FontView(mimeType, provider);
        }
        const contentData = await provider.requestContentData();
        if (TextUtils.ContentData.ContentData.isError(contentData)) {
            return new UI.EmptyWidget.EmptyWidget(i18nString(UIStrings.failedToLoadData), contentData.error);
        }
        if (!contentData.isTextContent) {
            return null;
        }
        if (!contentData.text) {
            return new UI.EmptyWidget.EmptyWidget(i18nString(UIStrings.nothingToPreview), '');
        }
        const parsedXML = SourceFrame.XMLView.XMLView.parseXML(contentData.text, contentData.mimeType);
        if (parsedXML) {
            return SourceFrame.XMLView.XMLView.createSearchableView(parsedXML);
        }
        const jsonView = await SourceFrame.JSONView.JSONView.createView(contentData.text);
        if (jsonView) {
            return jsonView;
        }
        const highlighterType = mimeType.replace(/;.*/, '') /* remove charset */ || provider.contentType().canonicalMimeType();
        return SourceFrame.ResourceSourceFrame.ResourceSourceFrame.createSearchableView(provider, highlighterType);
    }
}
//# sourceMappingURL=PreviewFactory.js.map