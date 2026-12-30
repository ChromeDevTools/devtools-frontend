// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api, @devtools/no-lit-render-outside-of-view */
import * as Common from '../../../../core/common/common.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import * as Diff from '../../../../third_party/diff/diff.js';
import * as TextPrompt from '../../../../ui/components/text_prompt/text_prompt.js';
import * as Geometry from '../../../geometry/geometry.js';
import { nothing, render } from '../../../lit/lit.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';
import filteredListWidgetStyles from './filteredListWidget.css.js';
const UIStrings = {
    /**
     * @description Accessible name for the input prompt in the quick open dialog.
     */
    quickOpenPrompt: 'Quick open prompt',
    /**
     * @description Title for the quick open dialog.
     */
    quickOpen: 'Quick open',
    /**
     * @description Message displayed when a search returns no matching items.
     */
    noResultsFound: 'No results found',
    /**
     * @description Announcement for screen readers when navigating items in a list.
     * @example {Show Console} PH1
     * @example {2} PH2
     * @example {5} PH3
     */
    sItemSOfS: '{PH1}, item {PH2} of {PH3}',
    /**
     * @description Text announced by screen readers when an item has a new feature badge.
     */
    newFeature: 'New feature',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/quick_open/FilteredListWidget.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const FilteredListWidgetBase = Common.ObjectWrapper.eventMixin(UI.Widget.VBox);
export class FilteredListWidget extends FilteredListWidgetBase {
    promptHistory;
    scoringTimer;
    filterTimer;
    loadTimeout;
    refreshListWithCurrentResult;
    dialog;
    query = '';
    inputBoxElement;
    hintElement;
    bottomElementsContainer;
    progressElement;
    progressBarElement;
    items;
    list;
    itemElementsContainer;
    notFoundElement;
    prefix = '';
    provider;
    queryChangedCallback;
    constructor(provider, promptHistory, queryChangedCallback) {
        super({ useShadowDom: true });
        this.registerRequiredCSS(filteredListWidgetStyles);
        this.promptHistory = promptHistory || [];
        this.scoringTimer = 0;
        this.filterTimer = 0;
        this.loadTimeout = 0;
        this.contentElement.classList.add('filtered-list-widget');
        const listener = this.onKeyDown.bind(this);
        this.contentElement.addEventListener('keydown', listener);
        UI.ARIAUtils.markAsCombobox(this.contentElement);
        UI.ARIAUtils.setExpanded(this.contentElement, false);
        const hbox = this.contentElement.createChild('div', 'hbox');
        this.inputBoxElement = new TextPrompt.TextPrompt.TextPrompt();
        this.inputBoxElement.data = { ariaLabel: i18nString(UIStrings.quickOpenPrompt), prefix: '', suggestion: '' };
        this.inputBoxElement.addEventListener(TextPrompt.TextPrompt.PromptInputEvent.eventName, this.onInput.bind(this), false);
        this.inputBoxElement.setAttribute('jslog', `${VisualLogging.textField().track({
            change: true,
            keydown: 'ArrowUp|ArrowDown|PageUp|PageDown|Enter|Tab|>|@|:|?|!',
        })}`);
        hbox.appendChild(this.inputBoxElement);
        this.hintElement = hbox.createChild('span', 'filtered-list-widget-hint');
        this.bottomElementsContainer = this.contentElement.createChild('div', 'vbox');
        this.progressElement = this.bottomElementsContainer.createChild('div', 'filtered-list-widget-progress');
        this.progressBarElement = this.progressElement.createChild('div', 'filtered-list-widget-progress-bar');
        this.items = new UI.ListModel.ListModel();
        this.list = new UI.ListControl.ListControl(this.items, this, UI.ListControl.ListMode.EqualHeightItems);
        this.itemElementsContainer = this.list.element;
        this.itemElementsContainer.classList.add('container');
        this.bottomElementsContainer.appendChild(this.itemElementsContainer);
        this.itemElementsContainer.addEventListener('click', this.onClick.bind(this), false);
        this.itemElementsContainer.addEventListener('mousemove', this.onMouseMove.bind(this), false);
        UI.ARIAUtils.markAsListBox(this.itemElementsContainer);
        UI.ARIAUtils.setControls(this.inputBoxElement, this.itemElementsContainer);
        UI.ARIAUtils.setAutocomplete(this.inputBoxElement, "list" /* UI.ARIAUtils.AutocompleteInteractionModel.LIST */);
        this.notFoundElement = this.bottomElementsContainer.createChild('div', 'not-found-text');
        this.notFoundElement.classList.add('hidden');
        this.setDefaultFocusedElement(this.inputBoxElement);
        this.provider = provider;
        this.queryChangedCallback = queryChangedCallback;
    }
    static getHighlightRanges(text, query, caseInsensitive) {
        if (!query) {
            return '';
        }
        function rangesForMatch(text, query) {
            const opcodes = Diff.Diff.DiffWrapper.charDiff(query, text);
            let offset = 0;
            const ranges = [];
            for (let i = 0; i < opcodes.length; ++i) {
                const opcode = opcodes[i];
                if (opcode[0] === Diff.Diff.Operation.Equal) {
                    ranges.push(new TextUtils.TextRange.SourceRange(offset, opcode[1].length));
                }
                else if (opcode[0] !== Diff.Diff.Operation.Insert) {
                    return null;
                }
                offset += opcode[1].length;
            }
            return ranges;
        }
        let ranges = rangesForMatch(text, query);
        if (!ranges || caseInsensitive) {
            ranges = rangesForMatch(text.toUpperCase(), query.toUpperCase());
        }
        return ranges?.map(range => `${range.offset},${range.length}`).join(' ') || '';
    }
    setCommandPrefix(commandPrefix) {
        this.inputBoxElement.setPrefix(commandPrefix);
    }
    setCommandSuggestion(suggestion) {
        this.inputBoxElement.setSuggestion(suggestion);
    }
    setHintElement(hint, accessibleName) {
        this.hintElement.textContent = hint;
        UI.ARIAUtils.setLabel(this.hintElement, accessibleName);
    }
    showAsDialog(dialogTitle) {
        if (!dialogTitle) {
            dialogTitle = i18nString(UIStrings.quickOpen);
        }
        this.dialog = new UI.Dialog.Dialog('quick-open');
        UI.ARIAUtils.setLabel(this.dialog.contentElement, dialogTitle);
        this.dialog.setMaxContentSize(new Geometry.Size(576, 320));
        this.dialog.setSizeBehavior("SetExactWidthMaxHeight" /* UI.GlassPane.SizeBehavior.SET_EXACT_WIDTH_MAX_HEIGHT */);
        this.dialog.setContentPosition(null, 22);
        this.dialog.contentElement.style.setProperty('border-radius', 'var(--sys-shape-corner-medium)');
        this.dialog.contentElement.style.setProperty('box-shadow', 'var(--sys-elevation-level3)');
        this.show(this.dialog.contentElement);
        void this.dialog.once("hidden" /* UI.Dialog.Events.HIDDEN */).then(() => {
            this.dispatchEventToListeners("hidden" /* Events.HIDDEN */);
        });
        this.dialog.show();
    }
    setPrefix(prefix) {
        this.prefix = prefix;
    }
    setProvider(provider) {
        if (provider === this.provider) {
            return;
        }
        if (this.provider) {
            this.provider.detach();
        }
        this.clearTimers();
        this.provider = provider;
        if (this.isShowing()) {
            this.attachProvider();
        }
    }
    setQuerySelectedRange(startIndex, endIndex) {
        this.inputBoxElement.setSelectedRange(startIndex, endIndex);
    }
    attachProvider() {
        this.items.replaceAll([]);
        this.list.invalidateItemHeight();
        if (this.provider) {
            this.provider.setRefreshCallback(this.itemsLoaded.bind(this, this.provider));
            this.provider.attach();
        }
        this.itemsLoaded(this.provider);
    }
    cleanValue() {
        return this.query.substring(this.prefix.length).trim();
    }
    wasShown() {
        super.wasShown();
        UI.ARIAUtils.setExpanded(this.contentElement, true);
        this.attachProvider();
    }
    willHide() {
        super.willHide();
        if (this.provider) {
            this.provider.detach();
        }
        this.clearTimers();
        UI.ARIAUtils.setExpanded(this.contentElement, false);
    }
    clearTimers() {
        clearTimeout(this.filterTimer);
        clearTimeout(this.scoringTimer);
        clearTimeout(this.loadTimeout);
        this.filterTimer = 0;
        this.scoringTimer = 0;
        this.loadTimeout = 0;
        this.refreshListWithCurrentResult = undefined;
    }
    onEnter(event) {
        if (!this.provider) {
            return;
        }
        event.preventDefault();
        const index = this.list.selectedIndex();
        if (index < 0) {
            return;
        }
        const element = this.list.elementAtIndex(index);
        if (element) {
            void VisualLogging.logClick(element, event);
        }
        const selectedIndexInProvider = this.provider.itemCount() ? this.list.selectedItem() : null;
        this.selectItem(selectedIndexInProvider);
        if (this.dialog) {
            this.dialog.hide();
        }
    }
    itemsLoaded(provider) {
        if (this.loadTimeout || provider !== this.provider) {
            return;
        }
        this.loadTimeout = window.setTimeout(this.updateAfterItemsLoaded.bind(this), 0);
    }
    updateAfterItemsLoaded() {
        this.loadTimeout = 0;
        this.filterItems();
    }
    createElementForItem(item) {
        const wrapperElement = document.createElement('div');
        wrapperElement.className = 'filtered-list-widget-item';
        if (this.provider) {
            render(this.provider.renderItem(item, this.cleanValue()), wrapperElement);
            wrapperElement.setAttribute('jslog', `${VisualLogging.item(this.provider.jslogContextAt(item)).track({ click: true, resize: true })}`);
        }
        UI.ARIAUtils.markAsOption(wrapperElement);
        return wrapperElement;
    }
    heightForItem(_item) {
        // Let the list measure items for us.
        return 0;
    }
    isItemSelectable(_item) {
        return true;
    }
    selectedItemChanged(_from, _to, fromElement, toElement) {
        if (fromElement) {
            fromElement.classList.remove('selected');
        }
        if (toElement) {
            toElement.classList.add('selected');
        }
        UI.ARIAUtils.setActiveDescendant(this.inputBoxElement, toElement);
    }
    onClick(event) {
        const item = this.list.itemForNode(event.target);
        if (item === null) {
            return;
        }
        event.consume(true);
        this.selectItem(item);
        if (this.dialog) {
            this.dialog.hide();
        }
    }
    /**
     * Builds the comma-separated announcement string read by screen readers
     * when navigating list items. Walks down to leaf elements (treating
     * `<devtools-highlight>` as a single leaf so unhighlighted sibling text
     * around `<span class="highlight">` matches is preserved), skips `<style>`,
     * and maps `.new-badge` elements to the localized "New feature" label.
     */
    textForSelectedItem() {
        const selectedElement = this.list.elementAtIndex(this.list.selectedIndex());
        if (!selectedElement) {
            return '';
        }
        const parts = [];
        const collect = (element) => {
            if (element.localName === 'style') {
                return;
            }
            if (element.classList.contains('new-badge')) {
                parts.push(i18nString(UIStrings.newFeature));
                return;
            }
            if (!element.children.length || element.localName === 'devtools-highlight') {
                const text = element.textContent?.trim();
                if (text) {
                    parts.push(text);
                }
                return;
            }
            for (const child of element.children) {
                collect(child);
            }
        };
        collect(selectedElement);
        return parts.join(', ');
    }
    onMouseMove(event) {
        const item = this.list.itemForNode(event.target);
        if (item === null) {
            return;
        }
        this.list.selectItem(item);
        const text = this.textForSelectedItem();
        if (text) {
            UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.sItemSOfS, { PH1: text, PH2: this.list.selectedIndex() + 1, PH3: this.items.length }));
        }
    }
    setQuery(query) {
        this.query = query;
        this.inputBoxElement.focus();
        this.inputBoxElement.setText(query);
        void this.queryChanged();
        this.scheduleFilter();
    }
    tabKeyPressed() {
        const userEnteredText = this.query;
        let completion;
        for (let i = this.promptHistory.length - 1; i >= 0; i--) {
            if (this.promptHistory[i] !== userEnteredText && this.promptHistory[i].startsWith(userEnteredText)) {
                completion = this.promptHistory[i];
                break;
            }
        }
        // If there is an auto-completion, press 'tab' first time will show the auto-completion, second time will rewrite
        // the query. Otherwise it will select the next item.
        if (completion) {
            const selection = this.inputBoxElement.getComponentSelection();
            if (selection && selection.toString().trim() !== '') {
                this.setQuery(completion);
                return true;
            }
            this.inputBoxElement.focus();
            this.inputBoxElement.setText(completion);
            this.inputBoxElement.setSuggestion('');
            this.setQuerySelectedRange(userEnteredText.length, completion.length);
            return true;
        }
        return this.list.selectNextItem(true, false);
    }
    itemsFilteredForTest() {
        // Sniffed in tests.
    }
    filterItems() {
        this.filterTimer = 0;
        if (this.scoringTimer) {
            clearTimeout(this.scoringTimer);
            this.scoringTimer = 0;
            if (this.refreshListWithCurrentResult) {
                this.refreshListWithCurrentResult();
            }
        }
        if (!this.provider) {
            this.bottomElementsContainer.classList.toggle('hidden', true);
            this.itemsFilteredForTest();
            return;
        }
        this.bottomElementsContainer.classList.toggle('hidden', false);
        this.progressBarElement.style.transform = 'scaleX(0)';
        this.progressBarElement.classList.remove('filtered-widget-progress-fade', 'hidden');
        const query = this.provider.rewriteQuery(this.cleanValue());
        const filterRegex = query ? Platform.StringUtilities.filterRegex(query) : null;
        const filteredItems = [];
        const bestScores = [];
        const bestItems = [];
        const bestItemsToCollect = 100;
        let minBestScore = 0;
        const overflowItems = [];
        const scoreStartTime = window.performance.now();
        const maxWorkItems = Platform.NumberUtilities.clamp(10, 500, (this.provider.itemCount() / 10) | 0);
        scoreItems.call(this, 0);
        function compareIntegers(a, b) {
            return b - a;
        }
        function scoreItems(fromIndex) {
            if (!this.provider) {
                return;
            }
            this.scoringTimer = 0;
            let workDone = 0;
            let i;
            for (i = fromIndex; i < this.provider.itemCount() && workDone < maxWorkItems; ++i) {
                // Filter out non-matching items quickly.
                if (filterRegex && !filterRegex.test(this.provider.itemKeyAt(i))) {
                    continue;
                }
                // Score item.
                const score = this.provider.itemScoreAt(i, query);
                if (query) {
                    workDone++;
                }
                // Find its index in the scores array (earlier elements have bigger scores).
                if (score > minBestScore || bestScores.length < bestItemsToCollect) {
                    const index = Platform.ArrayUtilities.upperBound(bestScores, score, compareIntegers);
                    bestScores.splice(index, 0, score);
                    bestItems.splice(index, 0, i);
                    if (bestScores.length > bestItemsToCollect) {
                        // Best list is too large -> drop last elements.
                        const bestItemLast = bestItems[bestItems.length - 1];
                        if (bestItemLast) {
                            overflowItems.push(bestItemLast);
                        }
                        bestScores.length = bestItemsToCollect;
                        bestItems.length = bestItemsToCollect;
                    }
                    const bestScoreLast = bestScores[bestScores.length - 1];
                    if (bestScoreLast) {
                        minBestScore = bestScoreLast;
                    }
                }
                else {
                    filteredItems.push(i);
                }
            }
            this.refreshListWithCurrentResult = this.refreshList.bind(this, bestItems, overflowItems, filteredItems);
            // Process everything in chunks.
            if (i < this.provider.itemCount()) {
                this.scoringTimer = window.setTimeout(scoreItems.bind(this, i), 0);
                if (window.performance.now() - scoreStartTime > 50) {
                    this.progressBarElement.style.transform = 'scaleX(' + i / this.provider.itemCount() + ')';
                }
                return;
            }
            if (window.performance.now() - scoreStartTime > 100) {
                this.progressBarElement.style.transform = 'scaleX(1)';
                this.progressBarElement.classList.add('filtered-widget-progress-fade');
            }
            else {
                this.progressBarElement.classList.add('hidden');
            }
            this.refreshListWithCurrentResult();
        }
    }
    refreshList(bestItems, overflowItems, filteredItems) {
        this.refreshListWithCurrentResult = undefined;
        filteredItems = [...bestItems, ...overflowItems, ...filteredItems];
        this.updateNotFoundMessage(Boolean(filteredItems.length));
        const oldHeight = this.list.element.offsetHeight;
        this.items.replaceAll(filteredItems);
        if (filteredItems.length) {
            this.list.selectItem(filteredItems[0]);
        }
        if (this.list.element.offsetHeight !== oldHeight) {
            this.list.viewportResized();
        }
        this.itemsFilteredForTest();
    }
    updateNotFoundMessage(hasItems) {
        this.list.element.classList.toggle('hidden', !hasItems);
        this.notFoundElement.classList.toggle('hidden', hasItems);
        if (!hasItems && this.provider) {
            this.notFoundElement.textContent = this.provider.notFoundText(this.cleanValue());
            UI.ARIAUtils.LiveAnnouncer.alert(this.notFoundElement.textContent);
        }
    }
    onInput(event) {
        this.query = event.data;
        void this.queryChanged();
        this.scheduleFilter();
    }
    async queryChanged() {
        this.hintElement.classList.toggle('hidden', Boolean(this.query));
        if (this.queryChangedCallback) {
            await this.queryChangedCallback(this.query);
        }
        if (this.provider) {
            this.provider.queryChanged(this.cleanValue());
        }
    }
    updateSelectedItemARIA(_fromElement, _toElement) {
        return false;
    }
    onKeyDown(keyboardEvent) {
        let handled = false;
        switch (keyboardEvent.key) {
            case Platform.KeyboardUtilities.ENTER_KEY:
                if (!keyboardEvent.isComposing) { // Ignore ENTER to confirm selection in an IME
                    this.onEnter(keyboardEvent);
                }
                return;
            case Platform.KeyboardUtilities.TAB_KEY:
                if (keyboardEvent.shiftKey) {
                    handled = this.list.selectPreviousItem(true, false);
                    break;
                }
                handled = this.tabKeyPressed();
                break;
            case "ArrowUp" /* Platform.KeyboardUtilities.ArrowKey.UP */:
                handled = this.list.selectPreviousItem(true, false);
                break;
            case "ArrowDown" /* Platform.KeyboardUtilities.ArrowKey.DOWN */:
                handled = this.list.selectNextItem(true, false);
                break;
            case "PageUp" /* Platform.KeyboardUtilities.PageKey.UP */:
                handled = this.list.selectItemPreviousPage(false);
                break;
            case "PageDown" /* Platform.KeyboardUtilities.PageKey.DOWN */:
                handled = this.list.selectItemNextPage(false);
                break;
        }
        if (handled) {
            keyboardEvent.consume(true);
            const text = this.textForSelectedItem();
            if (text) {
                UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.sItemSOfS, { PH1: text, PH2: this.list.selectedIndex() + 1, PH3: this.items.length }));
            }
        }
    }
    scheduleFilter() {
        if (this.filterTimer) {
            return;
        }
        this.filterTimer = window.setTimeout(this.filterItems.bind(this), 0);
    }
    selectItem(itemIndex) {
        this.promptHistory.push(this.query);
        if (this.promptHistory.length > 100) {
            this.promptHistory.shift();
        }
        if (this.provider) {
            this.provider.selectItem(itemIndex, this.cleanValue());
        }
    }
}
export var Events;
(function (Events) {
    Events["HIDDEN"] = "hidden";
})(Events || (Events = {}));
export class Provider {
    refreshCallback;
    jslogContext = '';
    setRefreshCallback(refreshCallback) {
        this.refreshCallback = refreshCallback;
    }
    attach() {
    }
    itemCount() {
        return 0;
    }
    itemKeyAt(_itemIndex) {
        return '';
    }
    itemScoreAt(_itemIndex, _query) {
        return 1;
    }
    renderItem(_itemIndex, _query) {
        return nothing;
    }
    jslogContextAt(_itemIndex) {
        return this.jslogContext;
    }
    selectItem(_itemIndex, _promptValue) {
    }
    refresh() {
        if (this.refreshCallback) {
            this.refreshCallback();
        }
    }
    rewriteQuery(query) {
        return query;
    }
    queryChanged(_query) {
    }
    notFoundText(_query) {
        return i18nString(UIStrings.noResultsFound);
    }
    detach() {
    }
}
const registeredProviders = [];
export function registerProvider(registration) {
    registeredProviders.push(registration);
}
export function getRegisteredProviders() {
    return registeredProviders;
}
//# sourceMappingURL=FilteredListWidget.js.map