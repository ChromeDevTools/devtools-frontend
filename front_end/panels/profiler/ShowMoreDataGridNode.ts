// Copyright 2011 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as i18n from '../../core/i18n/i18n.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import {html, nothing, render} from '../../ui/lit/lit.js';

const UIStrings = {
  /**
   * @description Button label in a datagrid to show more rows before the current position.
   * @example {5} PH1
   */
  showDBefore: 'Show {PH1} before',
  /**
   * @description Button label in a datagrid to show more rows after the current position.
   * @example {5} PH1
   */
  showDAfter: 'Show {PH1} after',
  /**
   * @description Button label in a datagrid to show all remaining hidden rows.
   * @example {50} PH1
   */
  showAllD: 'Show all {PH1}',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/profiler/ShowMoreDataGridNode.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const showNextLabel = (chunkSize: number): string => i18nString(UIStrings.showDBefore, {PH1: chunkSize});
const showAllLabel = (totalSize: number): string => i18nString(UIStrings.showAllD, {PH1: totalSize});
const showLastLabel = (chunkSize: number): string => i18nString(UIStrings.showDAfter, {PH1: chunkSize});

/**
 * The label and the action of a button. The heap profiler web tests in
 * third_party/blink/web_tests/http/tests/devtools/profiler/ read the labels
 * and click the buttons through the `showNext`, `showAll` and `showLast`
 * properties of the node.
 */
export interface ButtonForTest {
  readonly textContent: string;
  click(): void;
}

export interface ViewInput {
  /** Whether this cell hosts the buttons. Only the first cell of the row does. */
  showButtons: boolean;
  /** The left padding of the cell in pixels, or 0 to keep the default padding. */
  indent: number;
  chunkSize: number;
  totalSize: number;
  onShowNextChunk: () => void;
  onShowAll: () => void;
  onShowLastChunk: () => void;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  if (!input.showButtons) {
    render(nothing, target, {container: {classes: ['show-more']}});
    return;
  }
  const attributes = input.indent ? {style: `padding-left: ${input.indent}px`} : {};
  const hasMultipleChunks = input.totalSize > input.chunkSize;
  // clang-format off
  render(html`
    <devtools-button
        .variant=${Buttons.Button.Variant.OUTLINED}
        .jslogContext=${'show-more'}
        ?hidden=${!hasMultipleChunks}
        @click=${input.onShowNextChunk}>
      ${showNextLabel(input.chunkSize)}
    </devtools-button>
    <devtools-button
        .variant=${Buttons.Button.Variant.OUTLINED}
        .jslogContext=${'show-all'}
        @click=${input.onShowAll}>
      ${showAllLabel(input.totalSize)}
    </devtools-button>
    <devtools-button
        .variant=${Buttons.Button.Variant.OUTLINED}
        .jslogContext=${'show-more'}
        ?hidden=${!hasMultipleChunks}
        @click=${input.onShowLastChunk}>
      ${showLastLabel(input.chunkSize)}
    </devtools-button>`,
    target, {container: {classes: ['show-more'], attributes}});
  // clang-format on
};

type ShowMoreDataGridNodeCallback = (arg0: number, arg1: number) => Promise<void>;
export class ShowMoreDataGridNode extends DataGrid.DataGrid.DataGridNode<ShowMoreDataGridNode> {
  readonly #callback: ShowMoreDataGridNodeCallback;
  #startPosition: number;
  #endPosition: number;
  readonly #chunkSize: number;
  override selectable: boolean;
  readonly #view: View;
  #buttonsCell: HTMLElement|null = null;

  constructor(callback: ShowMoreDataGridNodeCallback, startPosition: number, endPosition: number, chunkSize: number,
              view: View = DEFAULT_VIEW) {
    super({summaryRow: true}, false);
    this.#callback = callback;
    this.#startPosition = startPosition;
    this.#endPosition = endPosition;
    this.#chunkSize = chunkSize;
    this.#view = view;
    this.selectable = false;
  }

  get showNext(): ButtonForTest {
    return {textContent: showNextLabel(this.#chunkSize), click: () => this.#showNextChunk()};
  }

  get showAll(): ButtonForTest {
    return {textContent: showAllLabel(this.#endPosition - this.#startPosition), click: () => this.#showAll()};
  }

  get showLast(): ButtonForTest {
    return {textContent: showLastLabel(this.#chunkSize), click: () => this.#showLastChunk()};
  }

  #showNextChunk(): void {
    void this.#callback(this.#startPosition, this.#startPosition + this.#chunkSize);
  }

  #showAll(): void {
    void this.#callback(this.#startPosition, this.#endPosition);
  }

  #showLastChunk(): void {
    void this.#callback(this.#endPosition - this.#chunkSize, this.#endPosition);
  }

  #renderCell(cell: HTMLElement, showButtons: boolean): void {
    const input: ViewInput = {
      showButtons,
      indent: this.dataGrid ? this.depth * this.dataGrid.indentWidth : 0,
      chunkSize: this.#chunkSize,
      totalSize: this.#endPosition - this.#startPosition,
      onShowNextChunk: this.#showNextChunk.bind(this),
      onShowAll: this.#showAll.bind(this),
      onShowLastChunk: this.#showLastChunk.bind(this),
    };
    this.#view(input, undefined, cell);
  }

  #updateLabels(): void {
    if (this.#buttonsCell) {
      this.#renderCell(this.#buttonsCell, true);
    }
  }

  override createCells(element: Element): void {
    this.#buttonsCell = null;
    super.createCells(element);
  }

  override createCell(columnIdentifier: string): HTMLElement {
    const cell = this.createTD(columnIdentifier);
    const showButtons = !this.#buttonsCell;
    if (showButtons) {
      this.#buttonsCell = cell;
    }
    this.#renderCell(cell, showButtons);
    return cell;
  }

  setStartPosition(from: number): void {
    this.#startPosition = from;
    this.#updateLabels();
  }

  setEndPosition(to: number): void {
    this.#endPosition = to;
    this.#updateLabels();
  }

  override nodeSelfHeight(): number {
    return 40;
  }

  dispose(): void {
  }
}
