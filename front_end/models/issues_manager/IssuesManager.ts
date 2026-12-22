// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../bindings/bindings.js';
import * as Workspace from '../workspace/workspace.js';

import {BounceTrackingIssue} from './BounceTrackingIssue.js';
import {BuiltInAIIssue} from './BuiltInAIIssue.js';
import {ClientHintIssue} from './ClientHintIssue.js';
import {ConnectionAllowlistIssue} from './ConnectionAllowlistIssue.js';
import {ContentSecurityPolicyIssue} from './ContentSecurityPolicyIssue.js';
import {CookieDeprecationMetadataIssue} from './CookieDeprecationMetadataIssue.js';
import {CookieIssue} from './CookieIssue.js';
import {CorsIssue} from './CorsIssue.js';
import {CrossOriginEmbedderPolicyIssue, isCrossOriginEmbedderPolicyIssue} from './CrossOriginEmbedderPolicyIssue.js';
import {DeprecationIssue} from './DeprecationIssue.js';
import {ElementAccessibilityIssue} from './ElementAccessibilityIssue.js';
import {EmailVerificationRequestIssue} from './EmailVerificationRequestIssue.js';
import {FederatedAuthRequestIssue} from './FederatedAuthRequestIssue.js';
import {GenericIssue} from './GenericIssue.js';
import {HeavyAdIssue} from './HeavyAdIssue.js';
import type {Issue, IssueKind} from './Issue.js';
import {Events} from './IssuesManagerEvents.js';
import {LazyLoadImageIssue} from './LazyLoadImageIssue.js';
import {MixedContentIssue} from './MixedContentIssue.js';
import {PartitioningBlobURLIssue} from './PartitioningBlobURLIssue.js';
import {PermissionElementIssue} from './PermissionElementIssue.js';
import {PropertyRuleIssue} from './PropertyRuleIssue.js';
import {QuirksModeIssue} from './QuirksModeIssue.js';
import {SelectivePermissionsInterventionIssue} from './SelectivePermissionsInterventionIssue.js';
import {SharedArrayBufferIssue} from './SharedArrayBufferIssue.js';
import {SharedDictionaryIssue} from './SharedDictionaryIssue.js';
import {SourceFrameIssuesManager} from './SourceFrameIssuesManager.js';
import {SRIMessageSignatureIssue} from './SRIMessageSignatureIssue.js';
import {StylesheetLoadingIssue} from './StylesheetLoadingIssue.js';
import {UnencodedDigestIssue} from './UnencodedDigestIssue.js';
import {ViewportFitCoverMissingSafeAreaInsetTopIssue} from './ViewportFitCoverMissingSafeAreaInsetTopIssue.js';
import {WebInstallIssue} from './WebInstallIssue.js';
import {WebMCPToolRejectionIssue} from './WebMCPToolRejectionIssue.js';

export {Events} from './IssuesManagerEvents.js';

function createIssuesForBlockedByResponseIssue(
    issuesModel: SDK.IssuesModel.IssuesModel|null,
    inspectorIssue: Protocol.Audits.InspectorIssue): CrossOriginEmbedderPolicyIssue[] {
  const blockedByResponseIssueDetails = inspectorIssue.details.blockedByResponseIssueDetails;
  if (!blockedByResponseIssueDetails) {
    console.warn('BlockedByResponse issue without details received.');
    return [];
  }
  if (isCrossOriginEmbedderPolicyIssue(blockedByResponseIssueDetails.reason)) {
    return [new CrossOriginEmbedderPolicyIssue(blockedByResponseIssueDetails, issuesModel)];
  }
  return [];
}

const issueCodeHandlers =
    new Map<Protocol.Audits.InspectorIssueCode,
            (model: SDK.IssuesModel.IssuesModel|null, inspectorIssue: Protocol.Audits.InspectorIssue,
             frameManager: SDK.FrameManager.FrameManager|null) => Issue[]>(
        [
          [
            Protocol.Audits.InspectorIssueCode.CookieIssue,
            CookieIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.MixedContentIssue,
            MixedContentIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.HeavyAdIssue,
            HeavyAdIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.ContentSecurityPolicyIssue,
            ContentSecurityPolicyIssue.fromInspectorIssue,
          ],
          [Protocol.Audits.InspectorIssueCode.BlockedByResponseIssue, createIssuesForBlockedByResponseIssue],
          [
            Protocol.Audits.InspectorIssueCode.SharedArrayBufferIssue,
            SharedArrayBufferIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.SharedDictionaryIssue,
            SharedDictionaryIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.CorsIssue,
            CorsIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.QuirksModeIssue,
            QuirksModeIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.GenericIssue,
            GenericIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.DeprecationIssue,
            DeprecationIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.ClientHintIssue,
            ClientHintIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.EmailVerificationRequestIssue,
            EmailVerificationRequestIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.FederatedAuthRequestIssue,
            FederatedAuthRequestIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.BounceTrackingIssue,
            BounceTrackingIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.StylesheetLoadingIssue,
            StylesheetLoadingIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.PartitioningBlobURLIssue,
            PartitioningBlobURLIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.PropertyRuleIssue,
            PropertyRuleIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.CookieDeprecationMetadataIssue,
            CookieDeprecationMetadataIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.ElementAccessibilityIssue,
            ElementAccessibilityIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.SRIMessageSignatureIssue,
            SRIMessageSignatureIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.UnencodedDigestIssue,
            UnencodedDigestIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.ConnectionAllowlistIssue,
            ConnectionAllowlistIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.WebInstallIssue,
            WebInstallIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.PermissionElementIssue,
            PermissionElementIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.SelectivePermissionsInterventionIssue,
            SelectivePermissionsInterventionIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.LazyLoadImageIssue,
            LazyLoadImageIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.ViewportFitCoverMissingSafeAreaInsetTopIssue,
            ViewportFitCoverMissingSafeAreaInsetTopIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.BuiltInAIIssue,
            BuiltInAIIssue.fromInspectorIssue,
          ],
          [
            Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue,
            WebMCPToolRejectionIssue.fromInspectorIssue,
          ],
        ]);

export function isIssueCodeSupported(code: Protocol.Audits.InspectorIssueCode): boolean {
  return issueCodeHandlers.has(code);
}

/**
 * Each issue reported by the backend can result in multiple `Issue` instances.
 * Handlers are simple functions hard-coded into a map.
 */
export function createIssuesFromProtocolIssue(issuesModel: SDK.IssuesModel.IssuesModel|null,
                                              inspectorIssue: Protocol.Audits.InspectorIssue,
                                              frameManager: SDK.FrameManager.FrameManager|null): Issue[] {
  const handler = issueCodeHandlers.get(inspectorIssue.code);
  if (handler) {
    return handler(issuesModel, inspectorIssue, frameManager);
  }
  console.warn(`No handler registered for issue code ${inspectorIssue.code}`);
  return [];
}

export interface IssuesManagerCreationOptions {
  forceNew: boolean;
  frameManager?: SDK.FrameManager.FrameManager;
  /** Throw an error if this is not the first instance created */
  ensureFirst: boolean;
  showThirdPartyIssuesSetting?: Common.Settings.Setting<boolean>;
  hideIssueSetting?: Common.Settings.Setting<HideIssueMenuSetting>;
}

export type HideIssueMenuSetting = Record<string, IssueStatus>;

export const enum IssueStatus {
  HIDDEN = 'Hidden',
  UNHIDDEN = 'Unhidden',
}

export function defaultHideIssueByCodeSetting(): HideIssueMenuSetting {
  const setting: HideIssueMenuSetting = {};
  return setting;
}

export function getHideIssueByCodeSetting(settings: Common.Settings.Settings):
    Common.Settings.Setting<HideIssueMenuSetting> {
  return settings.createSetting('hide-issue-by-code-setting-experiment-2021', defaultHideIssueByCodeSetting());
}

/**
 * The `IssuesManager` is the central storage for issues. It collects issues from all the
 * `IssuesModel` instances in the page, and deduplicates them wrt their primary key.
 * It also takes care of clearing the issues when it sees a main-frame navigated event.
 * Any client can subscribe to the events provided, and/or query the issues via the public
 * interface.
 *
 * Additionally, the `IssuesManager` can filter Issues. All Issues are stored, but only
 * Issues that are accepted by the filter cause events to be fired or are returned by
 * `IssuesManager#issues()`.
 */
export class IssuesManager extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements
    SDK.TargetManager.SDKModelObserver<SDK.IssuesModel.IssuesModel> {
  #eventListeners = new WeakMap<SDK.IssuesModel.IssuesModel, Common.EventTarget.EventDescriptor>();
  #allIssues = new Map<string, Issue>();
  #filteredIssues = new Map<string, Issue>();
  #issueCounts = new Map<IssueKind, number>();
  #hiddenIssueCount = new Map<IssueKind, number>();
  #thirdPartyCookiePhaseoutIssueCount = new Map<IssueKind, number>();
  #issuesById = new Map<string, Issue>();
  #issuesByOutermostTarget: WeakMap<SDK.Target.Target, Set<Issue>> = new Map();
  #frameManager: SDK.FrameManager.FrameManager;
  #targetManager: SDK.TargetManager.TargetManager;
  readonly #showThirdPartyIssuesSetting?: Common.Settings.Setting<boolean>;
  readonly #hideIssueSetting?: Common.Settings.Setting<HideIssueMenuSetting>;
  constructor(
      showThirdPartyIssuesSetting: Common.Settings.Setting<boolean>|undefined,
      hideIssueSetting: Common.Settings.Setting<HideIssueMenuSetting>|undefined,
      frameManager: SDK.FrameManager.FrameManager,
      targetManager: SDK.TargetManager.TargetManager,
      workspace: Workspace.Workspace.WorkspaceImpl,
      debuggerWorkspaceBinding: Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
      cssWorkspaceBinding: Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding,
  ) {
    super();
    this.#showThirdPartyIssuesSetting = showThirdPartyIssuesSetting;
    this.#hideIssueSetting = hideIssueSetting;
    this.#frameManager = frameManager;
    this.#targetManager = targetManager;
    new SourceFrameIssuesManager(this, targetManager, workspace, debuggerWorkspaceBinding, cssWorkspaceBinding);
    this.#targetManager.observeModels(SDK.IssuesModel.IssuesModel, this);
    this.#targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                         SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.#onPrimaryPageChanged,
                                         this);
    this.#frameManager.addEventListener(SDK.FrameManager.Events.FRAME_ADDED_TO_TARGET, this.#onFrameAddedToTarget,
                                        this);

    // issueFilter uses the 'show-third-party-issues' setting. Clients of IssuesManager need
    // a full update when the setting changes to get an up-to-date issues list.
    this.#showThirdPartyIssuesSetting?.addChangeListener(() => this.#updateFilteredIssues());
    this.#hideIssueSetting?.addChangeListener(() => this.#updateFilteredIssues());
    this.#targetManager.observeTargets({
      targetAdded: (target: SDK.Target.Target) => {
        if (target.outermostTarget() === target) {
          this.#updateFilteredIssues();
        }
      },
      targetRemoved: (_: SDK.Target.Target) => {},
    },
                                       {scoped: true});
  }

  static instance(opts: IssuesManagerCreationOptions = {
    forceNew: false,
    ensureFirst: false,
  }): IssuesManager {
    if (Root.DevToolsContext.globalInstance().has(IssuesManager) && opts.ensureFirst) {
      throw new Error(
          'IssuesManager was already created. Either set "ensureFirst" to false or make sure that this invocation is really the first one.');
    }

    if (!Root.DevToolsContext.globalInstance().has(IssuesManager) || opts.forceNew) {
      /* eslint-disable @devtools/no-instance-of-migrated-singletons */
      Root.DevToolsContext.globalInstance().set(
          IssuesManager,
          new IssuesManager(
              opts.showThirdPartyIssuesSetting,
              opts.hideIssueSetting,
              opts.frameManager ?? SDK.FrameManager.FrameManager.instance(),
              SDK.TargetManager.TargetManager.instance(),
              Workspace.Workspace.WorkspaceImpl.instance(),
              Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(),
              Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance(),
              ));
      /* eslint-enable @devtools/no-instance-of-migrated-singletons */
    }

    return Root.DevToolsContext.globalInstance().get(IssuesManager);
  }

  static removeInstance(): void {
    Root.DevToolsContext.globalInstance().delete(IssuesManager);
  }

  #onPrimaryPageChanged(
      event: Common.EventTarget.EventTargetEvent<
          {frame: SDK.ResourceTreeModel.ResourceTreeFrame, type: SDK.ResourceTreeModel.PrimaryPageChangeType}>): void {
    const {frame, type} = event.data;
    const keptIssues = new Map<string, Issue>();
    for (const [key, issue] of this.#allIssues.entries()) {
      if (issue.isAssociatedWithRequestId(frame.loaderId)) {
        keptIssues.set(key, issue);
        // Keep issues for prerendered target alive in case of prerender-activation.
      } else if (
          (type === SDK.ResourceTreeModel.PrimaryPageChangeType.ACTIVATION) &&
          (frame.resourceTreeModel().target() === issue.model()?.target())) {
        keptIssues.set(key, issue);
        // Keep BounceTrackingIssues alive for non-user-initiated navigations.
      } else if (
          issue.code() === Protocol.Audits.InspectorIssueCode.BounceTrackingIssue ||
          issue.code() === Protocol.Audits.InspectorIssueCode.CookieIssue) {
        const networkManager = frame.resourceTreeModel().target().model(SDK.NetworkManager.NetworkManager);
        if (networkManager?.requestForLoaderId(frame.loaderId)?.hasUserGesture() === false) {
          keptIssues.set(key, issue);
        }
      }
    }
    this.#allIssues = keptIssues;
    this.#updateFilteredIssues();
  }

  #onFrameAddedToTarget(event: Common.EventTarget.EventTargetEvent<{frame: SDK.ResourceTreeModel.ResourceTreeFrame}>):
      void {
    const {frame} = event.data;
    // Determining third-party status usually requires the registered domain of the outermost frame.
    // When DevTools is opened after navigation has completed, issues may be received
    // before the outermost frame is available. Thus, we trigger a recalcuation of third-party-ness
    // when we attach to the outermost frame.
    if (frame.isOutermostFrame() && this.#targetManager.isInScope(frame.resourceTreeModel())) {
      this.#updateFilteredIssues();
    }
  }

  modelAdded(issuesModel: SDK.IssuesModel.IssuesModel): void {
    const listener = issuesModel.addEventListener(SDK.IssuesModel.Events.ISSUE_ADDED, this.#onIssueAddedEvent, this);
    this.#eventListeners.set(issuesModel, listener);
  }

  modelRemoved(issuesModel: SDK.IssuesModel.IssuesModel): void {
    const listener = this.#eventListeners.get(issuesModel);
    if (listener) {
      Common.EventTarget.removeEventListeners([listener]);
    }
  }

  #onIssueAddedEvent(event: Common.EventTarget.EventTargetEvent<SDK.IssuesModel.IssueAddedEvent>): void {
    const {issuesModel, inspectorIssue} = event.data;

    const issues = createIssuesFromProtocolIssue(issuesModel, inspectorIssue, this.#frameManager);
    for (const issue of issues) {
      this.addIssue(issuesModel, issue);
      const message = issue.maybeCreateConsoleMessage();
      if (!message) {
        continue;
      }
      issuesModel.target().model(SDK.ConsoleModel.ConsoleModel)?.addMessage(message);
    }
  }

  addIssue(issuesModel: SDK.IssuesModel.IssuesModel, issue: Issue): void {
    // Ignore issues without proper description; they are invisible to the user and only cause confusion.
    if (!issue.getDescription()) {
      return;
    }
    const primaryKey = issue.primaryKey();
    if (this.#allIssues.has(primaryKey)) {
      return;
    }
    this.#allIssues.set(primaryKey, issue);

    const outermostTarget = issuesModel.target().outermostTarget();
    if (outermostTarget) {
      let issuesForTarget = this.#issuesByOutermostTarget.get(outermostTarget);
      if (!issuesForTarget) {
        issuesForTarget = new Set();
        this.#issuesByOutermostTarget.set(outermostTarget, issuesForTarget);
      }
      issuesForTarget.add(issue);
    }
    if (this.#issueFilter(issue)) {
      this.#filteredIssues.set(primaryKey, issue);
      this.#issueCounts.set(issue.getKind(), 1 + (this.#issueCounts.get(issue.getKind()) || 0));
      const issueId = issue.getIssueId();
      if (issueId) {
        this.#issuesById.set(issueId, issue);
      }
      const values = this.#hideIssueSetting?.get();
      this.#updateIssueHiddenStatus(issue, values);

      if (CookieIssue.isThirdPartyCookiePhaseoutRelatedIssue(issue)) {
        this.#thirdPartyCookiePhaseoutIssueCount.set(
            issue.getKind(), 1 + (this.#thirdPartyCookiePhaseoutIssueCount.get(issue.getKind()) || 0));
      } else if (issue.isHidden()) {
        this.#hiddenIssueCount.set(issue.getKind(), 1 + (this.#hiddenIssueCount.get(issue.getKind()) || 0));
      }

      this.dispatchEventToListeners(Events.ISSUE_ADDED, {issuesModel, issue});
    }
    // Always fire the "count" event even if the issue was filtered out.
    // The result of `hasOnlyThirdPartyIssues` could still change.
    this.dispatchEventToListeners(Events.ISSUES_COUNT_UPDATED);
  }

  issues(): Iterable<Issue> {
    return this.#filteredIssues.values();
  }

  numberOfIssues(kind?: IssueKind): number {
    if (kind) {
      return (this.#issueCounts.get(kind) ?? 0) - this.numberOfHiddenIssues(kind) -
          this.numberOfThirdPartyCookiePhaseoutIssues(kind);
    }
    return this.#filteredIssues.size - this.numberOfHiddenIssues() - this.numberOfThirdPartyCookiePhaseoutIssues();
  }

  numberOfHiddenIssues(kind?: IssueKind): number {
    if (kind) {
      return this.#hiddenIssueCount.get(kind) ?? 0;
    }
    let count = 0;
    for (const num of this.#hiddenIssueCount.values()) {
      count += num;
    }
    return count;
  }

  numberOfThirdPartyCookiePhaseoutIssues(kind?: IssueKind): number {
    if (kind) {
      return this.#thirdPartyCookiePhaseoutIssueCount.get(kind) ?? 0;
    }
    let count = 0;
    for (const num of this.#thirdPartyCookiePhaseoutIssueCount.values()) {
      count += num;
    }
    return count;
  }

  numberOfAllStoredIssues(): number {
    return this.#allIssues.size;
  }

  #issueFilter(issue: Issue): boolean {
    const scopeTarget = this.#targetManager.scopeTarget();
    if (!scopeTarget) {
      return false;
    }
    if (!this.#issuesByOutermostTarget.get(scopeTarget)?.has(issue)) {
      return false;
    }
    return this.#showThirdPartyIssuesSetting?.get() || !issue.isCausedByThirdParty();
  }

  #updateIssueHiddenStatus(issue: Issue, values: HideIssueMenuSetting|undefined): void {
    const code = issue.code();
    // All issues are hidden via their code.
    // For hiding we check whether the issue code is present and has a value of IssueStatus.Hidden
    // assosciated with it. If all these conditions are met the issue is hidden.
    // IssueStatus is set in hidden issues menu.
    // In case a user wants to hide a specific issue, the issue code is added to "code" section
    // of our setting and its value is set to IssueStatus.Hidden. Then issue then gets hidden.
    if (values?.[code]) {
      const isHidden = values[code] === IssueStatus.HIDDEN;
      if (issue.isHidden() !== isHidden) {
        issue.setHidden(isHidden);
        this.dispatchEventToListeners(Events.ISSUE_HIDDEN_STATUS_UPDATED, {issue});
      }
    }
  }

  #updateFilteredIssues(): void {
    this.#filteredIssues.clear();
    this.#issueCounts.clear();
    this.#issuesById.clear();
    this.#hiddenIssueCount.clear();
    this.#thirdPartyCookiePhaseoutIssueCount.clear();
    const values = this.#hideIssueSetting?.get();
    for (const [key, issue] of this.#allIssues) {
      if (this.#issueFilter(issue)) {
        this.#updateIssueHiddenStatus(issue, values);
        this.#filteredIssues.set(key, issue);
        this.#issueCounts.set(issue.getKind(), 1 + (this.#issueCounts.get(issue.getKind()) ?? 0));
        if (issue.isHidden()) {
          this.#hiddenIssueCount.set(issue.getKind(), 1 + (this.#hiddenIssueCount.get(issue.getKind()) || 0));
        }
        const issueId = issue.getIssueId();
        if (issueId) {
          this.#issuesById.set(issueId, issue);
        }
      }
    }
    this.dispatchEventToListeners(Events.FULL_UPDATE_REQUIRED);
    this.dispatchEventToListeners(Events.ISSUES_COUNT_UPDATED);
  }

  unhideAllIssues(): void {
    for (const issue of this.#allIssues.values()) {
      if (issue.isHidden()) {
        issue.setHidden(false);
        this.dispatchEventToListeners(Events.ISSUE_HIDDEN_STATUS_UPDATED, {issue});
      }
    }
    this.#hideIssueSetting?.set(defaultHideIssueByCodeSetting());
  }

  getIssueById(id: string): Issue|undefined {
    return this.#issuesById.get(id);
  }
}

export interface IssueAddedEvent {
  issuesModel: SDK.IssuesModel.IssuesModel;
  issue: Issue;
}

export interface IssueHiddenStatusUpdatedEvent {
  issue: Issue;
}

export interface EventTypes {
  [Events.ISSUES_COUNT_UPDATED]: void;
  [Events.FULL_UPDATE_REQUIRED]: void;
  [Events.ISSUE_ADDED]: IssueAddedEvent;
  [Events.ISSUE_HIDDEN_STATUS_UPDATED]: IssueHiddenStatusUpdatedEvent;
}

// @ts-expect-error
globalThis.addIssueForTest = (issue: Protocol.Audits.InspectorIssue) => {
  // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
  const mainTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
  const issuesModel = mainTarget?.model(SDK.IssuesModel.IssuesModel);
  issuesModel?.issueAdded({issue});
};
