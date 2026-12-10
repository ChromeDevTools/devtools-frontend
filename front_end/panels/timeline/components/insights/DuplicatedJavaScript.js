// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Trace from '../../../../models/trace/trace.js';
import * as Buttons from '../../../../ui/components/buttons/buttons.js';
import * as UI from '../../../../ui/legacy/legacy.js';
import * as Lit from '../../../../ui/lit/lit.js';
import * as VisualLogging from '../../../../ui/visual_logging/visual_logging.js';
import * as Utils from '../../utils/utils.js';
import { BaseInsightComponent } from './BaseInsightComponent.js';
import { scriptRef } from './ScriptRef.js';
import { Table } from './Table.js';
const { UIStrings, i18nString } = Trace.Insights.Models.DuplicatedJavaScript;
const { html } = Lit;
const { widget } = UI.Widget;
export class DuplicatedJavaScript extends BaseInsightComponent {
    internalName = 'duplicated-javascript';
    #treemapData = null;
    #shouldShowTreemap() {
        if (!this.model) {
            return false;
        }
        return this.model.scripts.some(script => !!script.url);
    }
    hasAskAiSupport() {
        return true;
    }
    #openTreemap() {
        if (!this.model) {
            return;
        }
        if (!this.#treemapData) {
            this.#treemapData = Trace.Extras.Treemap.createTreemapData({ scripts: this.model.scripts }, this.model.duplication);
        }
        const windowNameSuffix = this.insightSetKey ?? 'devtools';
        Utils.Treemap.openTreemap(this.#treemapData, this.model.mainDocumentUrl, windowNameSuffix);
    }
    getEstimatedSavingsTime() {
        return this.model?.metricSavings?.FCP ?? null;
    }
    renderContent() {
        if (!this.model) {
            return Lit.nothing;
        }
        if (this.model.duplicationGroupedByNodeModules.size === 0) {
            return html `<div class="insight-section">${i18nString(UIStrings.noDuplicatedJavaScript)}</div>`;
        }
        const rows = [...this.model.duplicationGroupedByNodeModules.entries()].slice(0, 10).map(([source, data]) => {
            const scriptToOverlay = new Map();
            for (const { script } of data.duplicates) {
                scriptToOverlay.set(script, {
                    type: 'ENTRY_OUTLINE',
                    entry: script.request,
                    outlineReason: 'ERROR',
                });
            }
            return {
                values: [source, i18n.ByteUtilities.bytesToString(data.estimatedDuplicateBytes)],
                overlays: [...scriptToOverlay.values()],
                subRows: data.duplicates.map(({ script, attributedSize }, index) => {
                    let overlays;
                    const overlay = scriptToOverlay.get(script);
                    if (overlay) {
                        overlays = [overlay];
                    }
                    return {
                        values: [
                            scriptRef(script),
                            index === 0 ? '--' : i18n.ByteUtilities.bytesToString(attributedSize),
                        ],
                        overlays,
                    };
                }),
            };
        });
        let treemapButton;
        if (this.#shouldShowTreemap()) {
            treemapButton = html `<devtools-button
        .variant=${"outlined" /* Buttons.Button.Variant.OUTLINED */}
        jslog=${VisualLogging.action(`timeline.treemap.${this.internalName}-insight`).track({
                click: true,
            })}
        @click=${this.#openTreemap.bind(this)}
      >View Treemap</devtools-button>`;
        }
        // clang-format off
        return html `
      ${treemapButton}
      <div class="insight-section">
        ${widget(Table, {
            data: {
                insight: this,
                headers: [i18nString(UIStrings.columnSource), i18nString(UIStrings.columnDuplicatedBytes)],
                rows,
            }
        })}
      </div>
    `;
        // clang-format on
    }
}
//# sourceMappingURL=DuplicatedJavaScript.js.map