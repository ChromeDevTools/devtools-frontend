// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
/* eslint-disable @devtools/no-lit-render-outside-of-view */

import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';

import type * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Protocol from '../../generated/protocol.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import playerMessagesViewStyles from './playerMessagesView.css.js';

const {classMap} = Directives;

const UIStrings = {
  /**
   * @description A context menu item in the Console view of the Console panel.
   */
  default: 'Default',
  /**
   * @description Text in Network throttling selector of the Network panel.
   */
  custom: 'Custom',
  /**
   * @description Text for everything.
   */
  all: 'All',
  /**
   * @description Text for errors.
   */
  error: 'Error',
  /**
   * @description Text to indicate an item is a warning.
   */
  warning: 'Warning',
  /**
   * @description Sdk console message level info in Console view of the Console panel.
   */
  info: 'Info',
  /**
   * @description Debug log level.
   */
  debug: 'Debug',
  /**
   * @description Label for selecting between the set of log levels to show.
   */
  logLevel: 'Log level:',
  /**
   * @description Default text for user text entry for searching log messages.
   */
  filterByLogMessages: 'Filter by log messages',
  /**
   * @description The label for the group name that this error belongs to.
   */
  errorGroupLabel: 'Error group:',
  /**
   * @description The label for the numeric code associated with this error.
   */
  errorCodeLabel: 'Error code:',
  /**
   * @description The label for extra data associated with an error.
   */
  errorDataLabel: 'Data:',
  /**
   * @description The label for the stack trace associated with the error.
   */
  errorStackLabel: 'Stack trace:',
  /**
   * @description The label for a root cause error associated with this error.
   */
  errorCauseLabel: 'Caused by:',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/media/PlayerMessagesView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const DEFAULT_LEVELS: readonly Protocol.Media.PlayerMessageLevel[] = [
  Protocol.Media.PlayerMessageLevel.Error,
  Protocol.Media.PlayerMessageLevel.Warning,
  Protocol.Media.PlayerMessageLevel.Info,
];

const ALL_LEVELS: readonly Protocol.Media.PlayerMessageLevel[] = [
  Protocol.Media.PlayerMessageLevel.Error,
  Protocol.Media.PlayerMessageLevel.Warning,
  Protocol.Media.PlayerMessageLevel.Info,
  Protocol.Media.PlayerMessageLevel.Debug,
];

function levelLabel(level: Protocol.Media.PlayerMessageLevel): Common.UIString.LocalizedString {
  switch (level) {
    case Protocol.Media.PlayerMessageLevel.Error:
      return i18nString(UIStrings.error);
    case Protocol.Media.PlayerMessageLevel.Warning:
      return i18nString(UIStrings.warning);
    case Protocol.Media.PlayerMessageLevel.Info:
      return i18nString(UIStrings.info);
    case Protocol.Media.PlayerMessageLevel.Debug:
      return i18nString(UIStrings.debug);
  }
}

interface LevelMenuButtonOptions {
  levelSummaryText: string;
  selectedLevels: ReadonlySet<Protocol.Media.PlayerMessageLevel>;
  onSelectDefault: () => void;
  onSelectAll: () => void;
  onToggleLevel: (level: Protocol.Media.PlayerMessageLevel) => void;
}

function renderLevelMenuButton(options: LevelMenuButtonOptions): LitTemplate {
  const openMenu = (event: Event): void => {
    const buttonElement = event.currentTarget as HTMLElement;
    const buttonRect = buttonElement.getBoundingClientRect();
    const contextMenu = new UI.ContextMenu.ContextMenu(event, {
      x: buttonRect.left,
      y: buttonRect.top + buttonElement.offsetHeight,
      onSoftMenuClosed: () => setTimeout(() => buttonElement.removeAttribute('aria-expanded'), 50),
    });
    contextMenu.headerSection().appendItem(i18nString(UIStrings.default), options.onSelectDefault,
                                           {jslogContext: 'default'});
    contextMenu.headerSection().appendItem(i18nString(UIStrings.all), options.onSelectAll, {jslogContext: 'all'});
    for (const level of ALL_LEVELS) {
      contextMenu.defaultSection().appendCheckboxItem(
          levelLabel(level), () => options.onToggleLevel(level),
          {checked: options.selectedLevels.has(level), jslogContext: level});
    }
    buttonElement.setAttribute('aria-expanded', 'true');
    void contextMenu.show();
  };
  // clang-format off
  return html`
    <button
        type="button"
        class="toolbar-button toolbar-item toolbar-has-dropdown"
        title=${options.levelSummaryText}
        aria-label=${`${i18nString(UIStrings.logLevel)} ${options.levelSummaryText}`}
        aria-haspopup="true"
        jslog=${VisualLogging.dropDown('log-level').track({click: true})}
        @click=${openMenu}>
      <div class="toolbar-text">${options.levelSummaryText}</div>
      <devtools-icon name="triangle-down" class="toolbar-dropdown-arrow"></devtools-icon>
    </button>
  `;
  // clang-format on
}

interface MessageItem {
  type: 'message';
  level: Protocol.Media.PlayerMessageLevel;
  message: Protocol.Media.PlayerMessage;
}

interface ErrorItem {
  type: 'error';
  level: Protocol.Media.PlayerMessageLevel.Error;
  error: Protocol.Media.PlayerError;
}

type MessageOrErrorItem = MessageItem|ErrorItem;

export class PlayerMessagesView extends UI.Widget.VBox {
  readonly #headerPanel: HTMLElement;
  readonly #bodyPanel: HTMLElement;
  #items: MessageOrErrorItem[] = [];
  #selectedLevels = new Set<Protocol.Media.PlayerMessageLevel>(DEFAULT_LEVELS);
  #filterString = '';
  #filterInput?: UI.Toolbar.ToolbarInput;

  constructor() {
    super({jslog: `${VisualLogging.pane('messages')}`});
    this.registerRequiredCSS(playerMessagesViewStyles);

    this.#headerPanel = this.contentElement.createChild('div', 'media-messages-header');
    this.#bodyPanel = this.contentElement.createChild('div', 'media-messages-body');

    this.#filterInput = this.#createFilterInput();
    this.performUpdate();
  }

  #levelSummaryText(): Common.UIString.LocalizedString {
    if (this.#selectedLevels.size === ALL_LEVELS.length) {
      return i18nString(UIStrings.all);
    }
    if (this.#selectedLevels.size === DEFAULT_LEVELS.length &&
        DEFAULT_LEVELS.every(level => this.#selectedLevels.has(level))) {
      return i18nString(UIStrings.default);
    }
    if (this.#selectedLevels.size === 1) {
      const [onlyLevel] = this.#selectedLevels;
      return levelLabel(onlyLevel);
    }
    return i18nString(UIStrings.custom);
  }

  #onSelectDefault = (): void => {
    this.#selectedLevels = new Set(DEFAULT_LEVELS);
    this.performUpdate();
  };

  #onSelectAll = (): void => {
    this.#selectedLevels = new Set(ALL_LEVELS);
    this.performUpdate();
  };

  #onToggleLevel = (level: Protocol.Media.PlayerMessageLevel): void => {
    if (this.#selectedLevels.has(level)) {
      this.#selectedLevels.delete(level);
    } else {
      this.#selectedLevels.add(level);
    }
    this.performUpdate();
  };

  #createFilterInput(): UI.Toolbar.ToolbarInput {
    const filterInput = new UI.Toolbar.ToolbarFilter(i18nString(UIStrings.filterByLogMessages), 1, 1);
    filterInput.addEventListener(UI.Toolbar.ToolbarInput.Event.TEXT_CHANGED, (data: {data: string}) => {
      this.#filterByString(data as {
        data: string,
      });
    }, this);
    return filterInput;
  }

  override performUpdate(): void {
    this.#renderToolbar();
    this.#renderMessages();
  }

  #renderToolbar(): void {
    // clang-format off
    render(html`
      <devtools-toolbar class="media-messages-toolbar">
        <div class="toolbar-text">${i18nString(UIStrings.logLevel)}</div>
        ${renderLevelMenuButton({
          levelSummaryText: this.#levelSummaryText(),
          selectedLevels: this.#selectedLevels,
          onSelectDefault: this.#onSelectDefault,
          onSelectAll: this.#onSelectAll,
          onToggleLevel: this.#onToggleLevel,
        })}
        <div class="toolbar-divider"></div>
        ${this.#filterInput?.element}
      </devtools-toolbar>
    `, this.#headerPanel, {host: this});
    // clang-format on
  }

  #renderMessages(): void {
    // clang-format off
    render(html`
      ${this.#items.map(item => {
        const isUnselected = !this.#selectedLevels.has(item.level);
        let isFiltered = false;
        if (this.#filterString !== '') {
          if (item.type === 'message') {
            isFiltered = !item.message.message.includes(this.#filterString);
          } else {
            isFiltered = !this.#errorMatchesFilter(item.error, this.#filterString);
          }
        }
        const classes = {
          'media-messages-message-container': true,
          [`media-message-${item.level}`]: true,
          'media-messages-message-unselected': isUnselected,
          'media-messages-message-filtered': isFiltered,
        };
        return html`
          <div class=${classMap(classes)}>
            ${item.type === 'message' ? item.message.message : this.#renderError(item.error)}
          </div>
        `;
      })}
    `, this.#bodyPanel, {host: this});
    // clang-format on
  }

  #errorMatchesFilter(error: Protocol.Media.PlayerError, filter: string): boolean {
    if (error.errorType.includes(filter) || error.code.toString().includes(filter)) {
      return true;
    }
    for (const [key, value] of Object.entries(error.data)) {
      if (`${key}: ${value}`.includes(filter)) {
        return true;
      }
    }
    for (const stackEntry of error.stack) {
      if (`${stackEntry.file}:${stackEntry.line}`.includes(filter)) {
        return true;
      }
    }
    for (const cause of error.cause) {
      if (this.#errorMatchesFilter(cause, filter)) {
        return true;
      }
    }
    return false;
  }

  #filterByString(userStringData: {data: string}): void {
    this.#filterString = userStringData.data;
    this.performUpdate();
  }

  addMessage(message: Protocol.Media.PlayerMessage): void {
    this.#items.push({type: 'message', level: message.level, message});
    this.performUpdate();
  }

  #renderError(error: Protocol.Media.PlayerError): LitTemplate {
    // clang-format off
    return html`
      <div class="status-error-box">
        <div class="status-error-field-labeled">
          <span class="status-error-field-label"
            >${i18nString(UIStrings.errorGroupLabel)}</span
          >
          <span>${error.errorType}</span>
        </div>
        <div class="status-error-field-labeled">
          <span class="status-error-field-label"
            >${i18nString(UIStrings.errorCodeLabel)}</span
          >
          <span>${error.code}</span>
        </div>
        <div class="status-error-field-labeled">
        ${
          Object.keys(error.data).length !== 0
            ? html`<span class="status-error-field-label"
                  >${i18nString(UIStrings.errorDataLabel)}</span
                >
                <div>
                  ${Object.entries(error.data).map(
                    ([key, value]) => html`<div>${key}: ${value}</div>`,
                  )}
                </div>`
            : nothing
        }
        </div>
        <div class="status-error-field-labeled">
          ${
            error.stack.length !== 0
              ? html`<span class="status-error-field-label"
                    >${i18nString(UIStrings.errorStackLabel)}</span
                  >
                  <div>
                    ${error.stack.map(
                      stackEntry =>
                        html`<div>${stackEntry.file}:${stackEntry.line}</div>`,
                    )}
                  </div>`
              : nothing
          }
        </div>
        <div class="status-error-field-labeled">
          ${
            error.cause.length !== 0
              ? html`
                  <span class="status-error-field-label"
                    >${i18nString(UIStrings.errorCauseLabel)}</span
                  >
                  <div>
                    ${error.cause.map(cause => this.#renderError(cause))}
                  </div>
                `
              : nothing
          }
        </div>
      </div>
    `;
    // clang-format on
  }

  addError(error: Protocol.Media.PlayerError): void {
    this.#items.push({type: 'error', level: Protocol.Media.PlayerMessageLevel.Error, error});
    this.performUpdate();
  }
}
