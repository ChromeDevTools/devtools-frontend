// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/highlighting/highlighting.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as QuickOpen from '../../ui/legacy/components/quick_open/quick_open.js';
import {Directives, html, nothing, type TemplateResult} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import {FilePathScoreFunction} from './FilePathScoreFunction.js';
import filteredUISourceCodeListProviderStyles from './filteredUISourceCodeListProvider.css.js';

const UIStrings = {
  /**
   * @description Text in Filtered UISourceCode list provider of the Sources panel.
   */
  noFilesFound: 'No files found',
  /**
   * @description Name of an item that is on the ignore list.
   * @example {compile.html} PH1
   */
  sIgnoreListed: '{PH1} (ignore listed)',
  /**
   * @description Tag indicating a file is from the local workspace
   */
  workspace: 'Workspace',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/sources/FilteredUISourceCodeListProvider.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {classMap} = Directives;

const FILE_SYSTEM_SCORE_BONUS = 1_000_000;

export class FilteredUISourceCodeListProvider extends QuickOpen.FilteredListWidget.Provider {
  #queryLineNumberAndColumnNumber: string;
  #defaultScores: Map<Workspace.UISourceCode.UISourceCode, number>|null;
  #scorer: FilePathScoreFunction;
  #uiSourceCodes: Workspace.UISourceCode.UISourceCode[];
  readonly #uiSourceCodeIds: Set<string>;
  #query!: string;
  constructor() {
    super();

    this.#queryLineNumberAndColumnNumber = '';
    this.#defaultScores = null;
    this.#scorer = new FilePathScoreFunction('');

    this.#uiSourceCodes = [];
    this.#uiSourceCodeIds = new Set();
  }

  /**
   * Checks if the given UISourceCode belongs to a file system project.
   * This includes:
   * - Workspace.Workspace.projectTypes.FileSystem: Standard workspace folders added by the user.
   * - Workspace.Workspace.projectTypes.ConnectableFileSystem: Workspace folders connected via custom protocols.
   */
  #isFileSystemFile(uiSourceCode: Workspace.UISourceCode.UISourceCode): boolean {
    const projectType = uiSourceCode.project().type();
    return projectType === Workspace.Workspace.projectTypes.FileSystem ||
        projectType === Workspace.Workspace.projectTypes.ConnectableFileSystem;
  }

  #projectRemoved(event: Common.EventTarget.EventTargetEvent<Workspace.Workspace.Project>): void {
    const project = event.data;
    this.#populate(project);
    this.refresh();
  }

  #populate(skipProject?: Workspace.Workspace.Project): void {
    this.#uiSourceCodes = [];
    this.#uiSourceCodeIds.clear();
    for (const project of Workspace.Workspace.WorkspaceImpl.instance().projects()) {
      if (project !== skipProject && this.filterProject(project)) {
        for (const uiSourceCode of project.uiSourceCodes()) {
          if (this.#filterUISourceCode(uiSourceCode)) {
            this.#uiSourceCodes.push(uiSourceCode);
            this.#uiSourceCodeIds.add(uiSourceCode.canonicalScriptId());
          }
        }
      }
    }
  }

  #filterUISourceCode(uiSourceCode: Workspace.UISourceCode.UISourceCode): boolean {
    if (this.#uiSourceCodeIds.has(uiSourceCode.canonicalScriptId())) {
      return false;
    }
    if (Common.Settings.Settings.instance()
            .resolve(SettingsUI.SourcesSettings.navigatorJustMyCodeSettingDescriptor)
            .get() &&
        Workspace.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
            uiSourceCode)) {
      return false;
    }

    if (uiSourceCode.isFetchXHR()) {
      return false;
    }

    const binding = Persistence.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    return !binding || binding.fileSystem === uiSourceCode;
  }

  uiSourceCodeSelected(
      _uiSourceCode: Workspace.UISourceCode.UISourceCode|null, _lineNumber?: number, _columnNumber?: number): void {
    // Overridden by subclasses
  }

  filterProject(_project: Workspace.Workspace.Project): boolean {
    return true;
    // Overridden by subclasses
  }

  override itemCount(): number {
    return this.#uiSourceCodes.length;
  }

  itemContentTypeAt(itemIndex: number): Common.ResourceType.ResourceType {
    return this.#uiSourceCodes[itemIndex].contentType();
  }

  override itemKeyAt(itemIndex: number): string {
    return this.#uiSourceCodes[itemIndex].url();
  }

  setDefaultScores(defaultScores: Map<Workspace.UISourceCode.UISourceCode, number>|null): void {
    this.#defaultScores = defaultScores;
  }

  override itemScoreAt(itemIndex: number, query: string): number {
    const uiSourceCode = this.#uiSourceCodes[itemIndex];
    const score = this.#defaultScores ? (this.#defaultScores.get(uiSourceCode) || 0) : 0;
    const fileSystemBonus = this.#isFileSystemFile(uiSourceCode) ? FILE_SYSTEM_SCORE_BONUS : 0;

    if (!query || query.length < 2) {
      return score + fileSystemBonus;
    }

    if (this.#query !== query) {
      this.#query = query;
      this.#scorer = new FilePathScoreFunction(query);
    }

    let multiplier = 10;
    const isSnippet = Common.ParsedURL.schemeIs(uiSourceCode.url(), 'snippet:');
    const isUnboundLocalFile = uiSourceCode.project().type() === Workspace.Workspace.projectTypes.FileSystem &&
        !Persistence.Persistence.PersistenceImpl.instance().binding(uiSourceCode) && !isSnippet;

    if (isUnboundLocalFile) {
      multiplier = 5;
    }

    let contentTypeBonus = 0;
    if (uiSourceCode.contentType().isFromSourceMap() && !uiSourceCode.isKnownThirdParty()) {
      contentTypeBonus = 100;
    }
    if (uiSourceCode.contentType().isScript()) {
      // Bonus points for being a script if it is not ignore-listed. Note
      // that ignore listing logic does not apply to non-scripts.
      if (!Workspace.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
              uiSourceCode)) {
        contentTypeBonus += 50;
      }
    }

    const fullDisplayName = uiSourceCode.fullDisplayName();
    return score + multiplier * (contentTypeBonus + this.#scorer.calculateScore(fullDisplayName, null)) +
        fileSystemBonus;
  }

  override renderItem(itemIndex: number, query: string): TemplateResult {
    query = this.rewriteQuery(query);
    const uiSourceCode = this.#uiSourceCodes[itemIndex];
    const fullDisplayName = uiSourceCode.fullDisplayName();
    const indexes: number[] = [];
    new FilePathScoreFunction(query).calculateScore(fullDisplayName, indexes);
    const fileNameIndex = fullDisplayName.lastIndexOf('/');
    const isIgnoreListed =
        Workspace.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
            uiSourceCode);
    let tooltipText = fullDisplayName;

    if (isIgnoreListed) {
      tooltipText = i18nString(UIStrings.sIgnoreListed, {PH1: tooltipText});
    }

    const titleRanges = [];
    const subtitleRanges = [];

    if (indexes[0] > fileNameIndex) {
      for (let i = 0; i < indexes.length; ++i) {
        titleRanges.push({offset: indexes[i] - (fileNameIndex + 1), length: 1});
      }
    } else {
      for (let i = 0; i < indexes.length; ++i) {
        subtitleRanges.push({offset: indexes[i], length: 1});
      }
    }
    const isFileSystem = this.#isFileSystemFile(uiSourceCode);

    // clang-format off
    return html`
      <style>${filteredUISourceCodeListProviderStyles}</style>
      <div class="filtered-ui-source-code-list-item
                  ${classMap({'is-ignore-listed': isIgnoreListed})}">
        <devtools-highlight
            type="markup"
            ranges=${titleRanges.map(r => `${r.offset},${r.length}`).join(' ')}
            class="filtered-ui-source-code-title ${classMap({'search-mode': Boolean(query)})}">
          ${uiSourceCode.displayName() + (this.#queryLineNumberAndColumnNumber || '')}
        </devtools-highlight>
        <devtools-highlight
            type="markup"
            ranges=${subtitleRanges.map(r => `${r.offset},${r.length}`).join(' ')}
            class="filtered-ui-source-code-subtitle" title=${tooltipText}>
          ${this.#renderSubtitleElement(fullDisplayName.substring(0, fileNameIndex + 1))}
        </devtools-highlight>
        ${isFileSystem ? html`<span class="tag">${i18nString(UIStrings.workspace)}</span>` : nothing}
      </div>`;
    // clang-format on
  }

  #renderSubtitleElement(text: string): TemplateResult {
    let splitPosition = text.lastIndexOf('/');
    const maxTextLength = 43;
    if (text.length > maxTextLength) {
      splitPosition = text.length - maxTextLength;
    }
    // clang-format off
    return html`
      <div class="first-part">${text.substring(0, splitPosition)}</div>
      <div class="second-part">${text.substring(splitPosition)}</div>`;
    // clang-format on
  }

  override selectItem(itemIndex: number|null, promptValue: string): void {
    const parsedExpression = promptValue.trim().match(/^([^:]*)(:\d+)?(:\d+)?$/);
    if (!parsedExpression) {
      return;
    }

    let lineNumber;
    let columnNumber;
    if (parsedExpression[2]) {
      lineNumber = parseInt(parsedExpression[2].substr(1), 10) - 1;
    }
    if (parsedExpression[3]) {
      columnNumber = parseInt(parsedExpression[3].substr(1), 10) - 1;
    }
    const uiSourceCode = itemIndex !== null ? this.#uiSourceCodes[itemIndex] : null;
    this.uiSourceCodeSelected(uiSourceCode, lineNumber, columnNumber);
  }

  override rewriteQuery(query: string): string {
    query = query ? query.trim() : '';
    if (!query || query === ':') {
      return '';
    }
    const lineNumberMatch = query.match(/^([^:]+)((?::[^:]*){0,2})$/);
    this.#queryLineNumberAndColumnNumber = lineNumberMatch ? lineNumberMatch[2] : '';
    return lineNumberMatch ? lineNumberMatch[1] : query;
  }

  #uiSourceCodeAdded(event: Common.EventTarget.EventTargetEvent<Workspace.UISourceCode.UISourceCode>): void {
    const uiSourceCode = event.data;
    if (!this.#filterUISourceCode(uiSourceCode) || !this.filterProject(uiSourceCode.project())) {
      return;
    }
    this.#uiSourceCodes.push(uiSourceCode);
    this.#uiSourceCodeIds.add(uiSourceCode.canonicalScriptId());
    this.refresh();
  }

  override notFoundText(): string {
    return i18nString(UIStrings.noFilesFound);
  }

  override attach(): void {
    Workspace.Workspace.WorkspaceImpl.instance().addEventListener(Workspace.Workspace.Events.UISourceCodeAdded,
                                                                  this.#uiSourceCodeAdded, this);
    Workspace.Workspace.WorkspaceImpl.instance().addEventListener(Workspace.Workspace.Events.ProjectRemoved,
                                                                  this.#projectRemoved, this);
    this.#populate();
  }

  override detach(): void {
    Workspace.Workspace.WorkspaceImpl.instance().removeEventListener(Workspace.Workspace.Events.UISourceCodeAdded,
                                                                     this.#uiSourceCodeAdded, this);
    Workspace.Workspace.WorkspaceImpl.instance().removeEventListener(Workspace.Workspace.Events.ProjectRemoved,
                                                                     this.#projectRemoved, this);
    this.#queryLineNumberAndColumnNumber = '';
    this.#defaultScores = null;
  }
}
