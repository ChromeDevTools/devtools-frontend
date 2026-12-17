var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/models/comment_manager/CD4ABridge.ts
var CD4ABridge_exports = {};
__export(CD4ABridge_exports, {
  CD4ABridge: () => CD4ABridge,
  Events: () => Events3
});
import * as Common3 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as SDK from "../../core/sdk/sdk.js";

// ../../front_end/models/comment_manager/CommentManager.ts
var CommentManager_exports = {};
__export(CommentManager_exports, {
  CommentManager: () => CommentManager,
  CommentThread: () => CommentThread,
  Events: () => Events2
});
import * as Common2 from "../../core/common/common.js";
import * as Host2 from "../../core/host/host.js";

// ../../front_end/models/comment_manager/CommentThread.ts
var CommentThread_exports = {};
__export(CommentThread_exports, {
  CommentThread: () => CommentThread,
  Events: () => Events,
  RevealableThread: () => RevealableThread
});
import * as Common from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
var Events = /* @__PURE__ */ ((Events4) => {
  Events4["CHANGED"] = "Changed";
  return Events4;
})(Events || {});
var CommentThread = class extends Common.ObjectWrapper.ObjectWrapper {
  id = crypto.randomUUID();
  anchor;
  /** True for comments generated from the change tracker. */
  isGeneratedComment;
  #isOrphaned = false;
  comments;
  status = "DRAFT";
  #transmitted = false;
  /**
   * False until the developer has opened the thread since the agent last
   * responded. Only meaningful for RESOLVED threads.
   */
  responseSeen = false;
  constructor(options) {
    super();
    this.anchor = options.anchor;
    this.comments = options.comments ?? [];
    this.isGeneratedComment = Boolean(options.isGeneratedComment);
  }
  get isOrphaned() {
    return this.#isOrphaned;
  }
  setOrphaned(isOrphaned) {
    if (this.#isOrphaned === isOrphaned) {
      return;
    }
    this.#isOrphaned = isOrphaned;
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  /**
   * True once the thread has been taken by the agent (e.g. via CD4ABridge).
   */
  get transmitted() {
    return this.#transmitted;
  }
  /**
   * Marks the thread as taken by the agent.
   */
  markTransmitted() {
    if (this.#transmitted) {
      return;
    }
    this.#transmitted = true;
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  /**
   * Returns whether it was changed.
   */
  #saveText(text, author = "DEVELOPER") {
    if (text && text.trim().length > 0) {
      this.comments.push({
        author,
        text: text.trim(),
        timestamp: Date.now()
      });
      return true;
    }
    return false;
  }
  /**
   * Records UMA for a developer-authored comment when it leaves the DRAFT state.
   * Returns true if this is the first user comment. Returns false otherwise.
   */
  #recordCommentCreated(queued = false) {
    if (this.isGeneratedComment) {
      return;
    }
    const text = this.comments.find((c) => c.author === "DEVELOPER")?.text.trim();
    if (!text) {
      return;
    }
    Host.userMetrics.commentCreated(1);
    Host.userMetrics.commentSize(text.length);
    if (queued) {
      Host.userMetrics.commentQueued(1);
    }
    return;
  }
  save(text, author = "DEVELOPER") {
    let changed = this.#saveText(text, author);
    if (this.status === "DRAFT") {
      this.#recordCommentCreated(true);
      this.status = "ACTIVE";
      changed = true;
    }
    if (changed) {
      this.dispatchEventToListeners("Changed" /* CHANGED */);
    }
  }
  editComment(text) {
    const trimmed = text.trim();
    if (this.status !== "ACTIVE" || !trimmed) {
      return;
    }
    const comment = this.comments.find((c) => c.author === "DEVELOPER");
    if (!comment || comment.text === trimmed) {
      return;
    }
    comment.text = trimmed;
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  sendToAgent(text, author = "DEVELOPER") {
    let changed = this.#saveText(text, author);
    if (this.status === "DRAFT") {
      this.#recordCommentCreated();
    }
    if (this.status === "DRAFT" || this.status === "ACTIVE") {
      this.status = "SENT_TO_AGENT";
      changed = true;
    }
    if (changed) {
      this.dispatchEventToListeners("Changed" /* CHANGED */);
    }
  }
  resolve(replyText) {
    const reply = replyText?.trim();
    if (reply) {
      this.comments.push({
        author: "AGENT",
        text: reply,
        timestamp: Date.now()
      });
    }
    if (this.status !== "RESOLVED" || reply) {
      this.responseSeen = false;
    }
    this.status = "RESOLVED";
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  /**
   * Marks the agent response of a RESOLVED thread as seen by the developer.
   */
  markResponseSeen() {
    if (this.status !== "RESOLVED" || this.responseSeen) {
      return;
    }
    this.responseSeen = true;
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
};
var RevealableThread = class {
  constructor(thread, position) {
    this.thread = thread;
    this.position = position;
  }
  thread;
  position;
};

// ../../front_end/models/comment_manager/CommentManager.ts
var Events2 = /* @__PURE__ */ ((Events4) => {
  Events4["COMMENT_THREADS_CHANGED"] = "CommentThreadsChanged";
  Events4["COMMENT_MODE_CHANGED"] = "CommentModeChanged";
  Events4["AGENT_ATTACHED_CHANGED"] = "AgentAttachedChanged";
  return Events4;
})(Events2 || {});
var CommentManager = class extends Common2.ObjectWrapper.ObjectWrapper {
  #commentThreads = /* @__PURE__ */ new Map();
  #commentMode = false;
  #agentAttached = false;
  #onThreadChanged() {
    this.dispatchEventToListeners("CommentThreadsChanged" /* COMMENT_THREADS_CHANGED */, this.getCommentThreads());
  }
  setAgentAttached(value) {
    if (this.#agentAttached === value) {
      return;
    }
    this.#agentAttached = value;
    if (!value) {
      this.setCommentMode(false);
    }
    this.dispatchEventToListeners("AgentAttachedChanged" /* AGENT_ATTACHED_CHANGED */, value);
  }
  isAgentAttached() {
    return this.#agentAttached;
  }
  setCommentMode(active) {
    if (active && !this.#agentAttached) {
      return;
    }
    if (this.#commentMode === active) {
      return;
    }
    this.#commentMode = active;
    this.dispatchEventToListeners("CommentModeChanged" /* COMMENT_MODE_CHANGED */, active);
  }
  isCommentMode() {
    return this.#commentMode;
  }
  createCommentThread(anchor, text, author = "DEVELOPER", isGeneratedComment) {
    const comments = text !== void 0 ? [{
      author,
      text,
      timestamp: Date.now()
    }] : [];
    const thread = new CommentThread({
      anchor,
      comments,
      isGeneratedComment
    });
    thread.addEventListener("Changed" /* CHANGED */, this.#onThreadChanged, this);
    this.#commentThreads.set(thread.id, thread);
    this.dispatchEventToListeners("CommentThreadsChanged" /* COMMENT_THREADS_CHANGED */, this.getCommentThreads());
    return thread;
  }
  getCommentThread(id) {
    return this.#commentThreads.get(id);
  }
  getCommentThreads() {
    return Array.from(this.#commentThreads.values());
  }
  /**
   * Returns the threads that were sent to the agent and marks them as
   * transmitted. By default, threads that were transmitted before are
   * skipped.
   */
  takeComments({ includeTransmitted = false } = {}) {
    const threads = [];
    const newlyTransmitted = [];
    for (const thread of this.#commentThreads.values()) {
      if (thread.status !== "SENT_TO_AGENT") {
        continue;
      }
      if (!thread.transmitted) {
        thread.markTransmitted();
        newlyTransmitted.push(thread);
        threads.push(thread);
      } else if (includeTransmitted) {
        threads.push(thread);
      }
    }
    const changeCount = newlyTransmitted.filter((thread) => thread.isGeneratedComment).length;
    const commentCount = newlyTransmitted.length - changeCount;
    if (commentCount > 0) {
      Host2.userMetrics.commentSharedWithAgent(commentCount);
    }
    if (changeCount > 0) {
      Host2.userMetrics.changeSharedWithAgent(changeCount);
    }
    return threads;
  }
  sendQueuedThreads() {
    for (const thread of this.getCommentThreads()) {
      if (thread.status === "ACTIVE") {
        thread.sendToAgent();
      }
    }
  }
  resolveCommentThread(threadId, replyText) {
    const thread = this.#commentThreads.get(threadId);
    if (!thread) {
      return false;
    }
    if (thread.status !== "RESOLVED") {
      Host2.userMetrics.commentResolved("Agent", 1);
    }
    thread.resolve(replyText);
    return true;
  }
  removeCommentThread(id) {
    const thread = this.#commentThreads.get(id);
    if (!thread) {
      return;
    }
    thread.removeEventListener("Changed" /* CHANGED */, this.#onThreadChanged, this);
    this.#commentThreads.delete(id);
    this.dispatchEventToListeners("CommentThreadsChanged" /* COMMENT_THREADS_CHANGED */, this.getCommentThreads());
  }
  clear() {
    this.setCommentMode(false);
    for (const thread of this.#commentThreads.values()) {
      thread.removeEventListener("Changed" /* CHANGED */, this.#onThreadChanged, this);
    }
    this.#commentThreads.clear();
    this.dispatchEventToListeners("CommentThreadsChanged" /* COMMENT_THREADS_CHANGED */, []);
  }
};

// ../../front_end/models/comment_manager/CD4ABridge.ts
var Events3 = /* @__PURE__ */ ((Events4) => {
  Events4["COMMENT_THREADS_CHANGED"] = "CommentThreadsChanged";
  return Events4;
})(Events3 || {});
var CD4ABridge = class extends Common3.ObjectWrapper.ObjectWrapper {
  #commentManager;
  #targetManager;
  #networkLog;
  #inspectorFrontendHost;
  #eventListeners;
  constructor(commentManager, targetManager, networkLog, inspectorFrontendHost = Host3.InspectorFrontendHost.InspectorFrontendHostInstance) {
    super();
    this.#commentManager = commentManager;
    this.#targetManager = targetManager;
    this.#networkLog = networkLog;
    this.#inspectorFrontendHost = inspectorFrontendHost;
    this.#eventListeners = [
      this.#commentManager.addEventListener(
        "CommentThreadsChanged" /* COMMENT_THREADS_CHANGED */,
        () => {
          this.dispatchEventToListeners("CommentThreadsChanged" /* COMMENT_THREADS_CHANGED */);
        }
      )
    ];
  }
  [Symbol.dispose]() {
    Common3.EventTarget.removeEventListeners(this.#eventListeners);
  }
  #getDOMNode(nodeSignature) {
    if (!this.#targetManager) {
      return void 0;
    }
    const target = this.#targetManager.targetById(nodeSignature.targetId);
    const domModel = target?.model(SDK.DOMModel.DOMModel);
    if (!domModel) {
      return void 0;
    }
    for (const node of domModel.idToDOMNode.values()) {
      if (node.backendNodeId() === nodeSignature.backendNodeId) {
        return node;
      }
    }
    return void 0;
  }
  #formatCommentText(thread) {
    const rawText = thread.comments[0]?.text ?? "";
    const details = [];
    if (thread.anchor.vePath) {
      details.push(`- DevTools VEPath: ${thread.anchor.vePath}`);
    }
    if (thread.anchor.textSignature) {
      details.push(`- DevTools element: ${thread.anchor.textSignature}`);
    }
    if (thread.anchor.node) {
      const domNode = this.#getDOMNode(thread.anchor.node);
      const simpleSelector = domNode?.simpleSelector();
      if (simpleSelector) {
        details.push(`- DOM node selector: ${simpleSelector}`);
      }
    }
    if (thread.anchor.editor) {
      const editorInfo = thread.anchor.editor.filePath ? `${thread.anchor.editor.filePath}:${thread.anchor.editor.lineNumber}` : `line ${thread.anchor.editor.lineNumber}`;
      details.push(`- Editor: ${editorInfo}`);
    }
    for (const line of thread.anchor.agentContext ?? []) {
      details.push(`- ${line}`);
    }
    if (details.length === 0) {
      return rawText;
    }
    return rawText ? `${rawText}

${details.join("\n")}` : details.join("\n");
  }
  getCommentThreads(options) {
    const previouslyTransmittedIds = new Set(this.#commentManager.getCommentThreads().filter((thread) => thread.transmitted).map((thread) => thread.id));
    const threads = this.#commentManager.takeComments(options);
    return threads.map((thread) => {
      const threadPayload = {
        id: thread.id,
        text: this.#formatCommentText(thread)
      };
      if (previouslyTransmittedIds.has(thread.id)) {
        threadPayload.previouslyTransmitted = true;
      }
      if (thread.anchor.networkRequestId) {
        threadPayload.networkRequestId = thread.anchor.networkRequestId;
      }
      if (thread.anchor.node) {
        threadPayload.node = { ...thread.anchor.node };
      }
      return threadPayload;
    });
  }
  setAgentAttached(value) {
    this.#commentManager.setAgentAttached(value);
  }
  resolveCommentThread(threadId, replyText) {
    return this.#commentManager.resolveCommentThread(threadId, replyText);
  }
  async reveal(panelName, target) {
    if (panelName) {
      this.#inspectorFrontendHost.events.dispatchEventToListeners(
        Host3.InspectorFrontendHostAPI.Events.ShowPanel,
        panelName
      );
    }
    if (target?.networkRequestId && this.#networkLog) {
      const [request] = this.#networkLog.requestsForId(target.networkRequestId);
      if (request) {
        await Common3.Revealer.reveal(request);
      }
    }
    if (target?.node && this.#targetManager) {
      const sdkTarget = this.#targetManager.targetById(target.node.targetId);
      const domModel = sdkTarget?.model(SDK.DOMModel.DOMModel);
      if (domModel) {
        const cdpNodeId = target.node.backendNodeId;
        const nodeMap = await domModel.pushNodesByBackendIdsToFrontend(/* @__PURE__ */ new Set([cdpNodeId]));
        const node = nodeMap?.get(cdpNodeId);
        if (node) {
          await Common3.Revealer.reveal(node);
        }
      }
    }
  }
};
export {
  CD4ABridge_exports as CD4ABridge,
  CommentManager_exports as CommentManager,
  CommentThread_exports as CommentThread
};
//# sourceMappingURL=comment_manager.js.map
