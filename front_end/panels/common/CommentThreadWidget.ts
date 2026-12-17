// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/spinners/spinners.js';
import '../../ui/components/tooltips/tooltips.js';

import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import type * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Input from '../../ui/components/input/input.js';
import * as MarkdownView from '../../ui/components/markdown_view/markdown_view.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import commentThreadWidgetStyles from './commentThreadWidget.css.js';
import {DOMNodeLink} from './DOMLinkifier.js';

const {html, render, Directives: {classMap, createRef, ref}} = Lit;
const {widget} = UI.Widget;

const UIStrings = {
  /**
   * @description Text next to the checkmark in the comment thread header indicating that comments have been sent to
   * the agent.
   */
  sent: 'Sent',
  /**
   * @description Tooltip and accessible label for the icon button in the comment thread header that deletes a queued
   * comment (a comment saved locally but not yet sent to the agent).
   */
  deleteQueuedComment: 'Delete queued comment',
  /**
   * @description Tooltip on the text of a queued comment (a comment saved locally but not yet sent to the agent).
   * Clicking the text, or pressing Enter or Space while it has focus, opens it for editing.
   */
  editQueuedComment: 'Edit queued comment',
  /**
   * @description Alt text for the checkmark icon in the comment thread header indicating that comments have been sent
   * to the agent.
   */
  sentCheckmark: 'Sent checkmark',
  /**
   * @description Text next to a spinner in the comment thread header indicating that the agent has picked up the
   * comments and is working on them.
   */
  working: 'Working',
  /**
   * @description Label for the agent response section in the comment thread.
   */
  response: 'Response:',
  /**
   * @description Label for the aria-label of the save edited comment button.
   */
  save: 'Save',
  /**
   * @description Label for the aria-label of the add comment button.
   */
  sendToAgent: 'Send to agent',
  /**
   * @description Label of the submit button while the Cmd (Mac) or Ctrl (Windows/Linux) key is held. Clicking it
   * saves the comment locally so that it is sent to the agent together with the next comment, instead of immediately.
   */
  queueComment: 'Queue comment',
  /**
   * @description aria-label for the comment text area.
   */
  commentInputAriaLabel: 'Comment input',
  /**
   * @description Placeholder text for the comment text area, explaining the keyboard shortcut that queues a comment
   * (saves it locally so it is sent to the agent together with the next comment).
   * @example {Ctrl} PH1
   */
  queueCommentsPlaceholder: '{PH1} + \u21b5 to queue comments',
  /**
   * @description Accessible description for the Send to agent button, informing screen reader users of the keyboard
   * shortcut to queue the comment instead of sending it immediately.
   * @example {Ctrl} PH1
   */
  queueCommentAriaDescription: 'Press {PH1}+Enter to queue the comment',
  /**
   * @description Banner text shown at the bottom of a comment thread when the element the comment was
   * attached to has been removed and can no longer be found.
   */
  elementNoLongerAvailable: 'The element is no longer available',
} as const;

const UIStringsNotTranslate = {
  /**
   * @description Disclaimer text in the info tooltips of the comment thread and the comments pane.
   */
  inputDisclaimer:
      'Comments and content attached to comments, and DOM/CSS changes recorded in the comment mode are sent to the connected third-party agent to assist with debugging and code updates',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/common/CommentThreadWidget.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const lockedString = i18n.i18n.lockedString;

/**
 * Returns the disclaimer about the data that is sent to the connected agent. The comment thread and the comments
 * pane both show it in their info tooltips.
 */
export function inputDisclaimer(): string {
  return lockedString(UIStringsNotTranslate.inputDisclaimer);
}

/**
 * Either the DOM node the thread is anchored to, or a plain text label for anchors that are not
 * DOM nodes (e.g. network requests).
 */
export type Title = {
  node: SDK.DOMModel.DOMNode,
}|{text: string};

export interface ViewInput {
  title: Title;
  comments: CommentManager.CommentManager.Comment[];
  commentText: string;
  /** Placeholder for the comment text area, including the platform-specific queue shortcut. */
  placeholder: string;
  /** Accessible description for the submit button, explaining the platform-specific queue shortcut. */
  queueCommentDescription: string;
  /** Whether Cmd (Mac) or Ctrl (other platforms) is currently held, switching submit to "queue". */
  isQueueModifierPressed: boolean;
  /** True when the element the thread is anchored to has been removed. */
  elementRemoved: boolean;
  textAreaRef: Lit.Directives.Ref<HTMLTextAreaElement>;
  status: CommentManager.CommentManager.CommentThreadStatus;
  /** Whether the thread has been taken by the agent. */
  transmitted: boolean;
  isEditing: boolean;
  onAddComment: (text: string) => void;
  onQueueComment: (text: string) => void;
  onCommentTextChange: (event: Event) => void;
  onDeleteQueuedComment: () => void;
  onSaveEdit: (text: string) => void;
  onSetEditMode: (value: boolean) => void;
  /** Reports Cmd (Mac) / Ctrl (other platforms) state while typing in the textarea. */
  onQueueModifierChange: (pressed: boolean) => void;
}

export const DEFAULT_VIEW = (input: ViewInput, _output: undefined, target: HTMLElement): void => {
  const hasComment = input.comments.length > 0;
  const showCommentInput = !hasComment || input.isEditing;
  let buttonText;

  if (input.isEditing) {
    buttonText = i18nString(UIStrings.save);
  } else {
    buttonText = input.isQueueModifierPressed ? i18nString(UIStrings.queueComment) : i18nString(UIStrings.sendToAgent);
  }

  const submit = (queue: boolean): void => {
    if (input.isEditing) {
      input.onSaveEdit(input.commentText);
      return;
    }

    if (queue) {
      input.onQueueComment(input.commentText);
    } else {
      input.onAddComment(input.commentText);
    }
  };

  // clang-format off
  const renderHeaderStatus = (): Lit.LitTemplate => {
    if (!hasComment) {
      return Lit.nothing;
    }

    switch (input.status) {
      case 'SENT_TO_AGENT':
        if (input.transmitted) {
          // clang-format off
          return html`
            <div class="working-status">
              <devtools-spinner></devtools-spinner>
              <span>${i18nString(UIStrings.working)}</span>
            </div>
          `;
          // clang-format on
        }
        // clang-format off
        return html`
          <div class="sent-status">
            <devtools-icon
              class="check-icon"
              name="checkmark"
              aria-label=${i18nString(UIStrings.sentCheckmark)}>
            </devtools-icon>
            <span>${i18nString(UIStrings.sent)}</span>
          </div>
        `;
        // clang-format on
      case 'ACTIVE':
        // clang-format off
        return html`
          <devtools-button
            class="delete-button"
            aria-label=${i18nString(UIStrings.deleteQueuedComment)}
            .iconName=${'bin'}
            .variant=${Buttons.Button.Variant.ICON}
            .size=${Buttons.Button.Size.SMALL}
            .title=${i18nString(UIStrings.deleteQueuedComment)}
            @click=${input.onDeleteQueuedComment}
          ></devtools-button>
        `;
        // clang-format on
      default:
        return Lit.nothing;
    }
  };

  // clang-format off
  render(html`
    <style>@scope to (devtools-widget > *) { ${Input.textInputStyles} }</style>
    <style>${commentThreadWidgetStyles}</style>
    <div
      class="comment-thread-widget ${classMap({submitted: !showCommentInput})}"
      jslog=${VisualLogging.popover('comment-thread')}>
      <div class="header">
        <span class="selected-item">
          ${'node' in input.title ?
            widget(DOMNodeLink, {node: input.title.node}) :
            html`<span class="selected-item-text">${input.title.text}</span>`}
        </span>
        <div class="header-actions">
          ${renderHeaderStatus()}
        </div>
      </div>

      ${showCommentInput ? html`
        <textarea
          ${ref(input.textAreaRef)}
          autofocus
          class="devtools-text-input input"
          rows="1"
          aria-label=${i18nString(UIStrings.commentInputAriaLabel)}
          .value=${input.commentText}
          @input=${input.onCommentTextChange}
          @keydown=${(event: KeyboardEvent) => {
            const queueModifier = UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event);
            input.onQueueModifierChange(queueModifier);
            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
              event.preventDefault();
              submit(queueModifier);
            }
          }}
          @keyup=${(event: KeyboardEvent) =>
            input.onQueueModifierChange(UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event))}
          @blur=${() => input.onQueueModifierChange(false)}
          jslog=${VisualLogging.textField('comments-input').track({keydown: 'Enter'})}
          placeholder=${input.placeholder}
        ></textarea>
        <div class="footer">
          <devtools-icon
            class="info-icon"
            name="info"
            aria-label="Info"
            aria-details="comment-thread-info-tooltip"
            tabindex="0"
          ></devtools-icon>
          <devtools-tooltip
            id="comment-thread-info-tooltip"
            variant="rich"
          >
            <div class="info-tooltip-container">
              ${inputDisclaimer()}
            </div>
          </devtools-tooltip>
          <devtools-button
            aria-label=${buttonText}
            .accessibleDescription=${input.isEditing ? undefined : input.queueCommentDescription}
            .disabled=${!input.commentText.trim()}
            @mousedown=${(event: MouseEvent) => {
              event.preventDefault();
            }}
            @click=${(event: MouseEvent) => submit(
              input.isQueueModifierPressed || UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event),
            )}
            jslog=${VisualLogging.action('comments-send-to-agent').track({click: true})}>
            ${buttonText}
          </devtools-button>
        </div>
      ` : html`<div class="thread-body">${input.comments.map(comment => comment.author === 'DEVELOPER' ? (
          input.status === 'ACTIVE' ? html`
            <button class="comment-text"
              autofocus
              title=${i18nString(UIStrings.editQueuedComment)}
              @click=${() => input.onSetEditMode(true)}
              jslog=${VisualLogging.action('comments-edit-queued-comment').track({click: true})}
            >${comment.text}</button>
          ` : html`
            <div class="comment-text">${comment.text}</div>
          `
        ) : html`
          <div class="agent-response">
            <div class="elbow"></div>
            <div class="response-content">
              <div class="response-header">${i18nString(UIStrings.response)}</div>
              ${MarkdownView.MarkdownView.renderTextAsMarkdown(
                comment.text,
                new MarkdownView.MarkdownView.MarkdownInsightRenderer(),
                {normalizeClosingFences: true},
              )}
            </div>
          </div>
        `)}</div>
      `}

      ${input.elementRemoved ? html`
        <div class="element-removed-banner" role="status">
          <span>${i18nString(UIStrings.elementNoLongerAvailable)}</span>
        </div>
      ` : Lit.nothing}
    </div>
  `, target);
  // clang-format on
};

type View = typeof DEFAULT_VIEW;

export class CommentThreadWidget extends UI.Widget.Widget {
  title: Title = {text: ''};
  #comments: CommentManager.CommentManager.Comment[] = [];
  #commentText = '';
  #status: CommentManager.CommentManager.CommentThreadStatus = 'DRAFT';
  #transmitted = false;
  #isQueueModifierPressed = false;
  #elementRemoved = false;
  #textAreaRef = createRef<HTMLTextAreaElement>();
  #view: View;
  #isEditing: boolean = false;
  onAddComment?: (text: string) => void;
  onQueueComment?: (text: string) => void;
  onDeleteQueuedComment?: () => void;
  onSaveEdit?: (text: string) => void;
  onStartEdit?: () => void;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
    void this.updateComplete.then(() => {
      this.#textAreaRef.value?.focus({preventScroll: true});
    });
  }

  override willHide(): void {
    this.#isQueueModifierPressed = false;
    super.willHide();
  }

  set comments(comments: CommentManager.CommentManager.Comment[]) {
    this.#comments = comments;
    this.requestUpdate();
  }

  set status(commentStatus: CommentManager.CommentManager.CommentThreadStatus) {
    this.#status = commentStatus;
    this.requestUpdate();
  }

  set transmitted(transmitted: boolean) {
    if (this.#transmitted === transmitted) {
      return;
    }
    this.#transmitted = transmitted;
    this.requestUpdate();
  }

  /**
   * When true, shows a banner indicating that the element the thread is anchored to has been removed.
   */
  set elementRemoved(elementRemoved: boolean) {
    if (this.#elementRemoved === elementRemoved) {
      return;
    }
    this.#elementRemoved = elementRemoved;
    this.requestUpdate();
  }

  get elementRemoved(): boolean {
    return this.#elementRemoved;
  }

  #onSetEditMode = (value: boolean): void => {
    const commentText = this.#comments.find(c => c.author === 'DEVELOPER')?.text;

    if (this.#status !== 'ACTIVE' || !commentText) {
      return;
    }

    this.onStartEdit?.();
    this.#commentText = commentText;
    this.#isEditing = value;
    this.requestUpdate();
    if (value) {
      // The clicked comment is replaced by the textarea (the `autofocus` element while editing).
      void this.updateComplete.then(() => this.focus());
    }
  };

  #handleQueueModifierChange = (pressed: boolean): void => {
    if (this.#isQueueModifierPressed !== pressed) {
      this.#isQueueModifierPressed = pressed;
      this.requestUpdate();
    }
  };

  #submit(text: string, callback: ((text: string) => void)|undefined): void {
    const commentText = text.trim();
    if (commentText && callback) {
      callback(commentText);
      this.#commentText = '';
      this.requestUpdate();
    }
  }

  #handleAddComment = (text: string): void => {
    this.#submit(text, this.onAddComment);
  };

  #handleQueueComment = (text: string): void => {
    this.#submit(text, this.onQueueComment);
  };

  #handleDeleteQueuedComment = (): void => {
    this.onDeleteQueuedComment?.();
  };

  #handleOnSaveEdit = (text: string): void => {
    this.#isEditing = false;
    this.#submit(text, this.onSaveEdit);
    this.requestUpdate();
    // The textarea is removed when leaving edit mode; focus moves to the `autofocus` comment.
    void this.updateComplete.then(() => this.focus());
  };

  #handleCommentTextChange = (event: Event): void => {
    const input = event.target as HTMLTextAreaElement;
    this.#commentText = input.value;
    this.requestUpdate();
  };

  override performUpdate(): void {
    const viewInput: ViewInput = {
      title: this.title,
      comments: this.#comments,
      commentText: this.#commentText,
      placeholder: i18nString(UIStrings.queueCommentsPlaceholder, {PH1: Host.Platform.isMac() ? '⌘' : 'Ctrl'}),
      queueCommentDescription:
          i18nString(UIStrings.queueCommentAriaDescription, {PH1: Host.Platform.isMac() ? 'Command' : 'Ctrl'}),
      isQueueModifierPressed: this.#isQueueModifierPressed,
      elementRemoved: this.#elementRemoved,
      textAreaRef: this.#textAreaRef,
      status: this.#status,
      transmitted: this.#transmitted,
      onAddComment: this.#handleAddComment,
      onQueueComment: this.#handleQueueComment,
      onCommentTextChange: this.#handleCommentTextChange,
      onDeleteQueuedComment: this.#handleDeleteQueuedComment,
      onQueueModifierChange: this.#handleQueueModifierChange,
      onSaveEdit: this.#handleOnSaveEdit,
      onSetEditMode: this.#onSetEditMode,
      isEditing: this.#isEditing,
    };
    this.#view(viewInput, undefined, this.contentElement);
  }
}

export async function computeCommentTitle(
    anchor: CommentManager.CommentManager.CommentAnchorSignature,
    ): Promise<Title> {
  if (anchor.node) {
    const target = SDK.TargetManager.TargetManager.instance().targetById(anchor.node.targetId);
    if (target) {
      const deferredNode = new SDK.DOMModel.DeferredDOMNode(
          target,
          anchor.node.backendNodeId as Protocol.DOM.BackendNodeId,
      );
      const node = await deferredNode.resolvePromise();
      if (node) {
        return {node};
      }
    }
  }

  if (anchor.networkRequestId) {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const request = target?.model(SDK.NetworkManager.NetworkManager)?.requestForId(anchor.networkRequestId);
    if (request) {
      return {text: request.name()};
    }
  }

  return {text: anchor.textSignature || ''};
}
