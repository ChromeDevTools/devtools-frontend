// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as UI from '../../ui/legacy/legacy.js';
const UIStrings = {
    /**
     * @description Placeholder text shown when a JavaScript VM isolate has no label in the Performance panel.
     */
    empty: '(empty)',
    /**
     * @description Title for the dropdown to select a JavaScript VM instance in the Performance panel.
     */
    selectJavascriptVmInstance: 'Select JavaScript VM instance',
};
const str_ = i18n.i18n.registerUIStrings('panels/timeline/IsolateSelector.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export var Events;
(function (Events) {
    Events["CHANGED"] = "Changed";
})(Events || (Events = {}));
/**
 * Tracks the JavaScript VM isolates that can be profiled and which of them is
 * selected. The Performance panel renders the options as a `<select>` and
 * re-renders whenever `Events.CHANGED` fires.
 */
export class IsolateSelector extends Common.ObjectWrapper.ObjectWrapper {
    #targetManager;
    #isolateManager;
    #isolates = new Map();
    #selectedId = null;
    constructor(targetManager, isolateManager) {
        super();
        this.#targetManager = targetManager;
        this.#isolateManager = isolateManager;
        this.#isolateManager.observeIsolates(this);
        this.#targetManager.addEventListener("NameChanged" /* SDK.TargetManager.Events.NAME_CHANGED */, this.targetChanged, this);
        this.#targetManager.addEventListener("InspectedURLChanged" /* SDK.TargetManager.Events.INSPECTED_URL_CHANGED */, this.targetChanged, this);
    }
    get title() {
        return i18nString(UIStrings.selectJavascriptVmInstance);
    }
    options() {
        return [...this.#isolates].map(([id, isolate]) => ({ id, title: this.#isolateTitle(isolate) }));
    }
    selectedId() {
        return this.#selectedId;
    }
    select(id) {
        const isolate = this.#isolates.get(id);
        if (!isolate) {
            return;
        }
        this.#selectedId = id;
        const model = isolate.runtimeModel();
        UI.Context.Context.instance().setFlavor(SDK.CPUProfilerModel.CPUProfilerModel, model?.target().model(SDK.CPUProfilerModel.CPUProfilerModel) ?? null);
        this.dispatchEventToListeners("Changed" /* Events.CHANGED */);
    }
    #isolateTitle(isolate) {
        const modelCountByName = new Map();
        for (const model of isolate.models()) {
            const target = model.target();
            const name = this.#targetManager.rootTarget() !== target ? target.name() : '';
            const parsedURL = new Common.ParsedURL.ParsedURL(target.inspectedURL());
            const domain = parsedURL.isValid ? parsedURL.domain() : '';
            const title = target.decorateLabel(domain && name ? `${domain}: ${name}` : name || domain || i18nString(UIStrings.empty));
            modelCountByName.set(title, (modelCountByName.get(title) || 0) + 1);
        }
        const modelTitles = [];
        for (const [name, count] of modelCountByName) {
            const modelTitle = count > 1 ? `${name} (${count})` : name;
            modelTitles.push(modelTitle);
        }
        return modelTitles.join(', ') || i18nString(UIStrings.empty);
    }
    isolateAdded(isolate) {
        this.#isolates.set(isolate.id(), isolate);
        this.dispatchEventToListeners("Changed" /* Events.CHANGED */);
    }
    isolateRemoved(isolate) {
        if (!this.#isolates.delete(isolate.id())) {
            return;
        }
        if (this.#selectedId === isolate.id()) {
            this.#selectedId = null;
            UI.Context.Context.instance().setFlavor(SDK.CPUProfilerModel.CPUProfilerModel, null);
        }
        this.dispatchEventToListeners("Changed" /* Events.CHANGED */);
    }
    isolateChanged(isolate) {
        if (this.#isolates.has(isolate.id())) {
            this.dispatchEventToListeners("Changed" /* Events.CHANGED */);
        }
    }
    targetChanged(event) {
        const target = event.data;
        const model = target.model(SDK.RuntimeModel.RuntimeModel);
        if (!model) {
            return;
        }
        const isolate = this.#isolateManager.isolateByModel(model);
        if (isolate) {
            this.isolateChanged(isolate);
        }
    }
}
//# sourceMappingURL=IsolateSelector.js.map