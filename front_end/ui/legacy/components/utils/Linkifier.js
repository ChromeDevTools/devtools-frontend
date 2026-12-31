// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api, @devtools/no-lit-render-outside-of-view */
import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import * as Bindings from '../../../../models/bindings/bindings.js';
import * as Breakpoints from '../../../../models/breakpoints/breakpoints.js';
import * as Workspace from '../../../../models/workspace/workspace.js';
import * as UIHelpers from '../../../helpers/helpers.js';
import { Directives, html, render } from '../../../lit/lit.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';
const { ref, ifDefined, classMap } = Directives;
const UIStrings = {
    /**
     * @description Fallback text displayed for a link when the URL or text is unknown.
     */
    unknown: '(unknown)',
    /**
     * @description Option in the link handling dropdown to automatically select the handler.
     */
    auto: 'Auto',
    /**
     * @description Context menu item to reveal an item in a specific destination panel or tool.
     * @example {Sources panel} PH1
     */
    revealInS: 'Reveal in {PH1}',
    /**
     * @description Context menu item to reveal an item in its destination.
     */
    reveal: 'Reveal',
    /**
     * @description Context menu item to open a link or resource using a registered extension.
     * @example {Extension} PH1
     */
    openUsingS: 'Open using {PH1}',
    /**
     * @description Label for the setting that controls how links are handled in the UI.
     */
    linkHandling: 'Link handling:',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/utils/Linkifier.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const instances = new Set();
let decorator = null;
const anchorsByUISourceCode = new WeakMap();
const infoByAnchor = new WeakMap();
const textByAnchor = new WeakMap();
// Maps a DevTools Extension origin to a particular LinkHandler.
const linkHandlers = new Map();
let linkHandlerSettingInstance;
export class Linkifier extends Common.ObjectWrapper.ObjectWrapper {
    maxLength;
    anchorsByTarget = new Map();
    locationPoolByTarget = new Map();
    useLinkDecorator;
    #anchorUpdaters;
    constructor(maxLengthForDisplayedURLs, useLinkDecorator) {
        super();
        this.maxLength = maxLengthForDisplayedURLs || UI.UIUtils.MaxLengthForDisplayedURLs;
        this.useLinkDecorator = Boolean(useLinkDecorator);
        this.#anchorUpdaters = new WeakMap();
        instances.add(this);
        SDK.TargetManager.TargetManager.instance().observeTargets(this);
        Workspace.Workspace.WorkspaceImpl.instance().addEventListener(Workspace.Workspace.Events.WorkingCopyChanged, this.#onWorkingCopyChangedOrCommitted, this);
        Workspace.Workspace.WorkspaceImpl.instance().addEventListener(Workspace.Workspace.Events.WorkingCopyCommitted, this.#onWorkingCopyChangedOrCommitted, this);
    }
    #onWorkingCopyChangedOrCommitted({ data: { uiSourceCode }, }) {
        const anchors = anchorsByUISourceCode.get(uiSourceCode);
        if (!anchors) {
            return;
        }
        for (const anchor of anchors) {
            const updater = this.#anchorUpdaters.get(anchor);
            if (!updater) {
                continue;
            }
            updater.call(this, anchor);
        }
    }
    static setLinkDecorator(linkDecorator) {
        console.assert(!decorator, 'Cannot re-register link decorator.');
        decorator = linkDecorator;
        linkDecorator.addEventListener("LinkIconChanged" /* LinkDecorator.Events.LINK_ICON_CHANGED */, onLinkIconChanged);
        for (const linkifier of instances) {
            linkifier.updateAllAnchorDecorations();
        }
        function onLinkIconChanged(event) {
            const uiSourceCode = event.data;
            const links = anchorsByUISourceCode.get(uiSourceCode) || [];
            for (const link of links) {
                Linkifier.updateLinkDecorations(link);
            }
        }
    }
    updateAllAnchorDecorations() {
        for (const anchors of this.anchorsByTarget.values()) {
            for (const anchor of anchors) {
                Linkifier.updateLinkDecorations(anchor);
            }
        }
    }
    static bindUILocation(anchor, uiLocation) {
        const linkInfo = Linkifier.linkInfo(anchor);
        if (!linkInfo) {
            return;
        }
        linkInfo.uiLocation = uiLocation;
        if (!uiLocation) {
            return;
        }
        const uiSourceCode = uiLocation.uiSourceCode;
        let sourceCodeAnchors = anchorsByUISourceCode.get(uiSourceCode);
        if (!sourceCodeAnchors) {
            sourceCodeAnchors = new Set();
            anchorsByUISourceCode.set(uiSourceCode, sourceCodeAnchors);
        }
        sourceCodeAnchors.add(anchor);
    }
    static bindUILocationForTest(anchor, uiLocation) {
        Linkifier.bindUILocation(anchor, uiLocation);
    }
    static unbindUILocation(anchor) {
        const info = Linkifier.linkInfo(anchor);
        if (!info?.uiLocation) {
            return;
        }
        const uiSourceCode = info.uiLocation.uiSourceCode;
        info.uiLocation = undefined;
        const sourceCodeAnchors = anchorsByUISourceCode.get(uiSourceCode);
        if (sourceCodeAnchors) {
            sourceCodeAnchors.delete(anchor);
        }
    }
    /**
     * When we link to a breakpoint condition, we need to stash the BreakpointLocation as the revealable
     * in the LinkInfo.
     */
    static bindBreakpoint(anchor, uiLocation) {
        const info = Linkifier.linkInfo(anchor);
        if (!info) {
            return;
        }
        const breakpoint = Breakpoints.BreakpointManager.BreakpointManager.instance().findBreakpoint(uiLocation);
        if (breakpoint) {
            info.revealable = breakpoint;
        }
    }
    /**
     * When we link to a breakpoint condition, we store the BreakpointLocation in the revealable.
     * Clear it when the LiveLocation updates.
     */
    static unbindBreakpoint(anchor) {
        const info = Linkifier.linkInfo(anchor);
        if (info?.revealable) {
            info.revealable = undefined;
        }
    }
    targetAdded(target) {
        this.anchorsByTarget.set(target, []);
        this.locationPoolByTarget.set(target, new Bindings.LiveLocation.LiveLocationPool());
    }
    targetRemoved(target) {
        const locationPool = this.locationPoolByTarget.get(target);
        this.locationPoolByTarget.delete(target);
        if (!locationPool) {
            return;
        }
        locationPool.disposeAll();
        const anchors = this.anchorsByTarget.get(target);
        if (!anchors) {
            return;
        }
        this.anchorsByTarget.delete(target);
        for (const anchor of anchors) {
            const info = Linkifier.linkInfo(anchor);
            if (!info) {
                continue;
            }
            Linkifier.unbindUILocation(anchor);
            const fallback = info.fallback;
            if (fallback) {
                anchor.replaceWith(fallback);
            }
        }
    }
    maybeLinkifyScriptLocation(target, scriptId, sourceURL, lineNumber, options) {
        let fallbackAnchor = null;
        const linkifyURLOptions = {
            lineNumber,
            maxLength: options?.maxLength ?? this.maxLength,
            columnNumber: options?.columnNumber,
            showColumnNumber: Boolean(options?.showColumnNumber),
            className: options?.className,
            tabStop: options?.tabStop,
            userMetric: options?.userMetric,
            jslogContext: options?.jslogContext || 'script-location',
            omitOrigin: options?.omitOrigin,
            allowPrivileged: options?.allowPrivileged,
        };
        const { columnNumber, className = '' } = linkifyURLOptions;
        if (sourceURL) {
            fallbackAnchor = Linkifier.linkifyURL(sourceURL, linkifyURLOptions);
        }
        if (!target || target.isDisposed()) {
            return fallbackAnchor;
        }
        const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
        if (!debuggerModel) {
            return fallbackAnchor;
        }
        // Prefer createRawLocationByScriptId() here, since it will always produce a correct
        // link, since the script ID is unique. Only fall back to createRawLocationByURL()
        // when all we have is an URL, which is not guaranteed to be unique.
        const rawLocation = scriptId ? debuggerModel.createRawLocationByScriptId(scriptId, lineNumber || 0, columnNumber) :
            debuggerModel.createRawLocationByURL(sourceURL, lineNumber || 0, columnNumber);
        if (!rawLocation) {
            return fallbackAnchor;
        }
        const createLinkOptions = {
            tabStop: options?.tabStop,
            jslogContext: 'script-location',
            allowPrivileged: options?.allowPrivileged,
        };
        const { link, linkInfo } = Linkifier.createLink(fallbackAnchor?.textContent ? fallbackAnchor.textContent : '', className, createLinkOptions);
        linkInfo.enableDecorator = this.useLinkDecorator;
        linkInfo.fallback = fallbackAnchor ?? undefined;
        linkInfo.userMetric = options?.userMetric;
        const pool = this.locationPoolByTarget.get(rawLocation.debuggerModel.target());
        if (!pool) {
            return fallbackAnchor;
        }
        const linkDisplayOptions = {
            showColumnNumber: linkifyURLOptions.showColumnNumber ?? false,
            maxLength: linkifyURLOptions.maxLength,
            revealBreakpoint: options?.revealBreakpoint,
        };
        const updateDelegate = async (liveLocation) => {
            await this.updateAnchor(link, linkDisplayOptions, liveLocation);
            this.dispatchEventToListeners("liveLocationUpdated" /* Events.LIVE_LOCATION_UPDATED */, liveLocation);
        };
        void Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createLiveLocation(rawLocation, updateDelegate.bind(this), pool);
        const anchors = this.anchorsByTarget.get(rawLocation.debuggerModel.target());
        anchors.push(link);
        return link;
    }
    linkifyScriptLocation(target, scriptId, sourceURL, lineNumber, options) {
        const scriptLink = this.maybeLinkifyScriptLocation(target, scriptId, sourceURL, lineNumber, options);
        const linkifyURLOptions = {
            lineNumber,
            maxLength: this.maxLength,
            className: options?.className,
            columnNumber: options?.columnNumber,
            showColumnNumber: Boolean(options?.showColumnNumber),
            tabStop: options?.tabStop,
            userMetric: options?.userMetric,
            jslogContext: options?.jslogContext || 'script-source-url',
            allowPrivileged: options?.allowPrivileged,
        };
        return scriptLink || Linkifier.linkifyURL(sourceURL, linkifyURLOptions);
    }
    linkifyRawLocation(rawLocation, fallbackUrl, className, options) {
        return this.linkifyScriptLocation(rawLocation.debuggerModel.target(), rawLocation.scriptId, fallbackUrl, rawLocation.lineNumber, {
            columnNumber: rawLocation.columnNumber,
            className,
            tabStop: options?.tabStop,
        });
    }
    maybeLinkifyConsoleCallFrame(target, callFrame, options) {
        const linkifyOptions = {
            ...options,
            columnNumber: callFrame.columnNumber,
        };
        return this.maybeLinkifyScriptLocation(target, String(callFrame.scriptId), callFrame.url, callFrame.lineNumber, linkifyOptions);
    }
    static linkifyUILocation(uiLocation, options) {
        const linkifyURLOptions = {
            ...options,
            lineNumber: uiLocation.lineNumber,
            columnNumber: uiLocation.columnNumber,
            showColumnNumber: Boolean(options?.showColumnNumber),
            className: options?.className,
            tabStop: options?.tabStop,
            userMetric: options?.userMetric,
            jslogContext: options?.jslogContext || 'script-location',
            omitOrigin: options?.omitOrigin,
        };
        const { className = '' } = linkifyURLOptions;
        const fallbackAnchor = Linkifier.linkifyURL(uiLocation.uiSourceCode.url(), linkifyURLOptions);
        const isIgnoreListed = (options?.ignoreListManager ?? Workspace.IgnoreListManager.IgnoreListManager.instance())
            .isUserIgnoreListedURL(uiLocation.uiSourceCode.url());
        fallbackAnchor.classList.toggle('ignore-list-link', isIgnoreListed);
        const createLinkOptions = {
            tabStop: options?.tabStop,
            jslogContext: 'script-location',
            allowPrivileged: options?.allowPrivileged,
        };
        const { link, linkInfo } = Linkifier.createLink(fallbackAnchor?.textContent ? fallbackAnchor.textContent : '', className, createLinkOptions);
        linkInfo.fallback = fallbackAnchor;
        linkInfo.userMetric = options?.userMetric;
        const linkDisplayOptions = {
            showColumnNumber: linkifyURLOptions.showColumnNumber ?? false,
            maxLength: linkifyURLOptions.maxLength ?? UI.UIUtils.MaxLengthForDisplayedURLs,
            revealBreakpoint: options?.revealBreakpoint,
        };
        Linkifier.updateAnchorFromUILocation(link, linkDisplayOptions, uiLocation, options?.ignoreListManager);
        return link;
    }
    static linkifyStackTraceFrame(frame, options) {
        const linkifyURLOptions = {
            ...options,
            lineNumber: frame.line,
            columnNumber: frame.column,
            showColumnNumber: Boolean(options?.showColumnNumber),
            className: options?.className,
            tabStop: options?.tabStop,
            userMetric: options?.userMetric,
            jslogContext: options?.jslogContext || 'script-location',
            omitOrigin: options?.omitOrigin,
        };
        const fallbackOptions = {
            ...linkifyURLOptions,
            showColumnNumber: frame.isWasm || Boolean(options?.showColumnNumber),
            omitLineAndRenderColumnAsHex: frame.isWasm,
        };
        const fallbackAnchor = Linkifier.linkifyURL(frame.url, fallbackOptions);
        const uiLocation = frame.toUiLocation(Workspace.Workspace.WorkspaceImpl.instance());
        if (!uiLocation) {
            const isIgnoreListed = (options?.ignoreListManager ?? Workspace.IgnoreListManager.IgnoreListManager.instance())
                .isUserIgnoreListedURL(frame.url);
            fallbackAnchor.classList.toggle('ignore-list-link', isIgnoreListed);
            return fallbackAnchor;
        }
        return Linkifier.linkifyUILocation(uiLocation, options);
    }
    linkifyStackTraceTopFrame(target, stackTrace) {
        console.assert(stackTrace.callFrames.length > 0);
        const { url, lineNumber, columnNumber } = stackTrace.callFrames[0];
        const fallbackAnchor = Linkifier.linkifyURL(url, {
            lineNumber,
            columnNumber,
            showColumnNumber: false,
            maxLength: this.maxLength,
            preventClick: true,
            jslogContext: 'script-source-url',
        });
        // HAR imported network logs have no associated NetworkManager.
        if (!target) {
            return fallbackAnchor;
        }
        // The contract is that disposed targets don't have a LiveLocationPool
        // associated, whereas all active targets have one such pool. This ensures
        // that the fallbackAnchor is only ever used when the target was disposed.
        const pool = this.locationPoolByTarget.get(target);
        if (!pool || target.isDisposed()) {
            return fallbackAnchor;
        }
        // All targets that can report stack traces also have a debugger model.
        const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
        const { link, linkInfo } = Linkifier.createLink('', '', { jslogContext: 'script-location' });
        linkInfo.enableDecorator = this.useLinkDecorator;
        linkInfo.fallback = fallbackAnchor;
        const linkDisplayOptions = { showColumnNumber: false, maxLength: this.maxLength };
        const updateDelegate = async (liveLocation) => {
            await this.updateAnchor(link, linkDisplayOptions, liveLocation);
            this.dispatchEventToListeners("liveLocationUpdated" /* Events.LIVE_LOCATION_UPDATED */, liveLocation);
        };
        void Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createStackTraceTopFrameLiveLocation(debuggerModel.createRawLocationsByStackTrace(stackTrace), updateDelegate.bind(this), pool);
        const anchors = this.anchorsByTarget.get(target);
        anchors.push(link);
        return link;
    }
    linkifyCSSLocation(rawLocation, classes) {
        const createLinkOptions = {
            tabStop: true,
            jslogContext: 'css-location',
        };
        const { link, linkInfo } = Linkifier.createLink('', classes || '', createLinkOptions);
        linkInfo.enableDecorator = this.useLinkDecorator;
        const pool = this.locationPoolByTarget.get(rawLocation.cssModel().target());
        if (!pool) {
            return link;
        }
        const linkDisplayOptions = { showColumnNumber: false, maxLength: this.maxLength };
        const updateDelegate = async (liveLocation) => {
            await this.updateAnchor(link, linkDisplayOptions, liveLocation);
            this.dispatchEventToListeners("liveLocationUpdated" /* Events.LIVE_LOCATION_UPDATED */, liveLocation);
        };
        void Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().createLiveLocation(rawLocation, updateDelegate.bind(this), pool);
        const anchors = this.anchorsByTarget.get(rawLocation.cssModel().target());
        anchors.push(link);
        return link;
    }
    reset() {
        // Create a copy of {keys} so {targetRemoved} can safely modify the map.
        for (const target of [...this.anchorsByTarget.keys()]) {
            this.targetRemoved(target);
            this.targetAdded(target);
        }
        this.listeners?.clear();
    }
    dispose() {
        Workspace.Workspace.WorkspaceImpl.instance().removeEventListener(Workspace.Workspace.Events.WorkingCopyChanged, this.#onWorkingCopyChangedOrCommitted, this);
        Workspace.Workspace.WorkspaceImpl.instance().removeEventListener(Workspace.Workspace.Events.WorkingCopyCommitted, this.#onWorkingCopyChangedOrCommitted, this);
        // Create a copy of {keys} so {targetRemoved} can safely modify the map.
        for (const target of [...this.anchorsByTarget.keys()]) {
            this.targetRemoved(target);
        }
        SDK.TargetManager.TargetManager.instance().unobserveTargets(this);
        instances.delete(this);
    }
    async updateAnchor(anchor, options, liveLocation) {
        Linkifier.unbindUILocation(anchor);
        if (options.revealBreakpoint) {
            Linkifier.unbindBreakpoint(anchor);
        }
        const uiLocation = await liveLocation.uiLocation();
        if (!uiLocation) {
            anchor.classList.add('invalid-link');
            anchor.removeAttribute('role');
            return;
        }
        this.#anchorUpdaters.set(anchor, function (anchor) {
            void this.updateAnchor(anchor, options, liveLocation);
        });
        Linkifier.updateAnchorFromUILocation(anchor, options, uiLocation);
    }
    static updateAnchorFromUILocation(anchor, options, uiLocation, ignoreListManager) {
        if (!uiLocation) {
            anchor.classList.add('invalid-link');
            anchor.removeAttribute('role');
            return;
        }
        Linkifier.bindUILocation(anchor, uiLocation);
        if (options.revealBreakpoint) {
            Linkifier.bindBreakpoint(anchor, uiLocation);
        }
        const text = uiLocation.linkText(true /* skipTrim */, options.showColumnNumber);
        Linkifier.setTrimmedText(anchor, text, options.maxLength);
        let titleText = uiLocation.uiSourceCode.url();
        if (uiLocation.uiSourceCode.mimeType() === 'application/wasm') {
            // For WebAssembly locations, we follow the conventions described in
            // github.com/WebAssembly/design/blob/master/Web.md#developer-facing-display-conventions
            if (typeof uiLocation.columnNumber === 'number') {
                titleText += `:0x${uiLocation.columnNumber.toString(16)}`;
            }
        }
        else {
            titleText += ':' + (uiLocation.lineNumber + 1);
            if (options.showColumnNumber && typeof uiLocation.columnNumber === 'number') {
                titleText += ':' + (uiLocation.columnNumber + 1);
            }
        }
        UI.Tooltip.Tooltip.install(anchor, titleText);
        const isIgnoreListed = Boolean(uiLocation?.isIgnoreListed(ignoreListManager ?? Workspace.IgnoreListManager.IgnoreListManager.instance()));
        anchor.classList.toggle('ignore-list-link', isIgnoreListed);
        Linkifier.updateLinkDecorations(anchor);
    }
    static updateLinkDecorations(anchor) {
        const info = Linkifier.linkInfo(anchor);
        if (!info?.enableDecorator) {
            return;
        }
        if (!decorator || !info.uiLocation) {
            return;
        }
        const icon = decorator.linkIcon(info.uiLocation.uiSourceCode);
        if (icon && anchor instanceof HTMLElement && anchor.firstElementChild instanceof HTMLElement) {
            anchor.firstElementChild?.style.setProperty('margin-left', '2px');
            render(icon, anchor, { renderBefore: anchor.firstElementChild });
        }
    }
    static renderLinkifiedUrl(url, options) {
        options = options || {
            showColumnNumber: false,
        };
        const text = options.text;
        const className = options.className || '';
        const lineNumber = options.lineNumber;
        const columnNumber = options.columnNumber;
        const showColumnNumber = options.showColumnNumber;
        const isPrivileged = Common.ParsedURL.isPrivilegedScheme(url);
        const preventClick = options.preventClick;
        const maxLength = options.maxLength || UI.UIUtils.MaxLengthForDisplayedURLs;
        const bypassURLTrimming = options.bypassURLTrimming;
        const omitOrigin = options.omitOrigin;
        const omitLineAndRenderColumnAsHex = options.omitLineAndRenderColumnAsHex;
        if (omitLineAndRenderColumnAsHex && showColumnNumber === false) {
            throw new Error('omitLineAndRenderColumnAsHex requires showColumnNumber to not be explicitly false');
        }
        if (!url || Common.ParsedURL.schemeIs(url, 'javascript:')) {
            // clang-format off
            return html `<span class=${className}>${text || url || i18nString(UIStrings.unknown)}</span>`;
            // clang-format on
        }
        // FIXME: Bindings.ResourceUtils.displayNameForURL should be called in presenters.
        let linkText = text || Bindings.ResourceUtils.displayNameForURL(url);
        if (omitOrigin) {
            const parsedUrl = URL.parse(url);
            if (parsedUrl) {
                linkText = url.replace(parsedUrl.origin, '');
            }
        }
        if (omitLineAndRenderColumnAsHex && !text) {
            if (typeof columnNumber === 'number') {
                linkText += ':0x' + columnNumber.toString(16);
            }
        }
        else if (typeof lineNumber === 'number' && !text) {
            linkText += ':' + (lineNumber + 1);
            if (showColumnNumber && typeof columnNumber === 'number') {
                linkText += ':' + (columnNumber + 1);
            }
        }
        if (isPrivileged && !options?.allowPrivileged) {
            return html `<span class=${className}>${linkText}</span>`;
        }
        const title = linkText !== url ? url : '';
        const linkOptions = {
            maxLength,
            title,
            href: url,
            preventClick,
            tabStop: options.tabStop,
            bypassURLTrimming,
            jslogContext: options.jslogContext || 'url',
            lineNumber,
            columnNumber,
            userMetric: options?.userMetric,
            onRef: options.onRef,
            allowPrivileged: options?.allowPrivileged,
            initiatorId: options.initiatorId,
        };
        return Linkifier.renderLink(linkText, className, linkOptions);
    }
    /**
     * @deprecated use renderLinkifiedUrl.
     */
    static linkifyURL(url, options) {
        const container = document.createDocumentFragment();
        render(Linkifier.renderLinkifiedUrl(url, options), container);
        return container.firstElementChild;
    }
    static linkifyRevealable(revealable, text, fallbackHref, title, className, jslogContext) {
        const createLinkOptions = {
            maxLength: UI.UIUtils.MaxLengthForDisplayedURLs,
            href: (fallbackHref),
            title,
            jslogContext,
        };
        const { link, linkInfo } = Linkifier.createLink(text, className || '', createLinkOptions);
        linkInfo.revealable = revealable;
        return link;
    }
    /** Renders a link that reveals `revealable` when clicked. */
    static renderRevealable(revealable, text, fallbackHref, options) {
        return Linkifier.renderLink(text, options?.className || '', {
            maxLength: UI.UIUtils.MaxLengthForDisplayedURLs,
            href: fallbackHref,
            title: options?.title,
            jslogContext: options?.jslogContext,
            onRef: options?.onRef,
            revealable,
        });
    }
    static renderLink(text, className, options) {
        const maxLength = options?.maxLength;
        const title = options?.title;
        const href = options?.href;
        const preventClick = options?.preventClick;
        const tabStop = options?.tabStop;
        const bypassURLTrimming = options?.bypassURLTrimming;
        const jslogContext = options?.jslogContext;
        const classes = {
            'devtools-link': true,
            'text-button': !preventClick,
            'link-style': !preventClick,
            'devtools-link-prevent-click': !!preventClick,
        };
        // More than one class name may be passed.
        for (const cls of className.split(' ')) {
            if (cls) {
                classes[cls] = true;
            }
        }
        const handler = (event) => {
            if (event instanceof KeyboardEvent && event.key !== Platform.KeyboardUtilities.ENTER_KEY && event.key !== ' ') {
                return;
            }
            if (Linkifier.handleClick(event)) {
                event.consume(true);
            }
        };
        const createRef = () => {
            return ref(link => {
                if (!link) {
                    return;
                }
                options?.onRef?.(link);
                if (text instanceof HTMLElement) {
                    link.appendChild(text);
                }
                else if (bypassURLTrimming) {
                    link.removeChildren();
                    link.classList.add('devtools-link-styled-trim');
                    Linkifier.appendTextWithoutHashes(link, text);
                }
                else {
                    Linkifier.setTrimmedText(link, text, maxLength);
                }
                const linkInfo = {
                    url: options?.href,
                    lineNumber: options?.lineNumber,
                    columnNumber: options?.columnNumber,
                    userMetric: options?.userMetric,
                    allowPrivileged: options?.allowPrivileged,
                    initiatorId: options?.initiatorId,
                    revealable: options?.revealable,
                };
                infoByAnchor.set(link, linkInfo);
            });
        };
        const jslog = VisualLogging.link(jslogContext).track({ click: true });
        // clang-format off
        return preventClick ? html `<span
      class=${classMap(classes)}
      .href=${href}
      title=${ifDefined(title ? title : undefined)}
      jslog=${jslog}
      .tabIndex=${tabStop ? 0 : -1}
      role="link"
      ${createRef()}></span>` : html `<button
        @click=${handler}
        @keydown=${handler}
        class=${classMap(classes)}
        .href=${href}
        title=${ifDefined(title ? title : undefined)}
        jslog=${jslog}
        .tabIndex=${tabStop ? 0 : -1}
        role="link"
        ${createRef()}></button>`;
        // clang-format on
    }
    /**
     * @deprecated use renderLink.
     */
    static createLink(text, className, options) {
        const container = document.createDocumentFragment();
        render(Linkifier.renderLink(text, className, options), container);
        const link = container.firstElementChild;
        const linkInfo = infoByAnchor.get(link);
        return { link, linkInfo };
    }
    static setTrimmedText(link, text, maxLength) {
        link.removeChildren();
        if (maxLength && text.length > maxLength) {
            const middleSplit = splitMiddle(text, maxLength);
            Linkifier.appendTextWithoutHashes(link, middleSplit[0]);
            Linkifier.appendHiddenText(link, middleSplit[1]);
            Linkifier.appendTextWithoutHashes(link, middleSplit[2]);
        }
        else {
            Linkifier.appendTextWithoutHashes(link, text);
        }
        function splitMiddle(string, maxLength) {
            let leftIndex = Math.floor(maxLength / 2);
            let rightIndex = string.length - Math.ceil(maxLength / 2) + 1;
            const codePointAtRightIndex = string.codePointAt(rightIndex - 1);
            // Do not truncate between characters that use multiple code points (emojis).
            if (typeof codePointAtRightIndex !== 'undefined' && codePointAtRightIndex >= 0x10000) {
                rightIndex++;
                leftIndex++;
            }
            const codePointAtLeftIndex = string.codePointAt(leftIndex - 1);
            if (typeof codePointAtLeftIndex !== 'undefined' && leftIndex > 0 && codePointAtLeftIndex >= 0x10000) {
                leftIndex--;
            }
            return [string.substring(0, leftIndex), string.substring(leftIndex, rightIndex), string.substring(rightIndex)];
        }
    }
    static appendTextWithoutHashes(link, string) {
        const hashSplit = TextUtils.TextUtils.Utils.splitStringByRegexes(string, [/[a-f0-9]{20,}/g]);
        for (const match of hashSplit) {
            if (match.regexIndex === -1) {
                UI.UIUtils.createTextChild(link, Platform.StringUtilities.safeEscapeUnicode(match.value));
            }
            else {
                UI.UIUtils.createTextChild(link, match.value.substring(0, 7));
                Linkifier.appendHiddenText(link, match.value.substring(7));
            }
        }
    }
    static appendHiddenText(link, string) {
        const ellipsisNode = UI.UIUtils.createTextChild(link.createChild('span', 'devtools-link-ellipsis'), '…');
        textByAnchor.set(ellipsisNode, string);
    }
    static untruncatedNodeText(node) {
        return textByAnchor.get(node) || node.textContent || '';
    }
    static untruncatedTextContent(node) {
        return node.childTextNodes().map(Linkifier.untruncatedNodeText).join('');
    }
    static linkInfo(link) {
        return link ? infoByAnchor.get(link) || null : null;
    }
    static handleClick(event) {
        const link = event.currentTarget;
        if (UI.UIUtils.isBeingEdited(event.target) || link.hasSelection()) {
            return false;
        }
        const linkInfo = Linkifier.linkInfo(link);
        if (!linkInfo) {
            return false;
        }
        return Linkifier.invokeFirstAction(linkInfo);
    }
    static handleClickFromNewComponentLand(linkInfo) {
        Linkifier.invokeFirstAction(linkInfo);
    }
    static invokeFirstAction(linkInfo) {
        const actions = Linkifier.linkActions(linkInfo);
        // Only invoke a 'reveal' action on click so links without a reveal handler
        // do not fall back to 'clipboard' actions (such as copying the URL).
        const action = actions.find(a => a.section === 'reveal');
        if (action) {
            void action.handler.call(null);
            if (linkInfo.userMetric) {
                Host.userMetrics.actionTaken(linkInfo.userMetric);
            }
            return true;
        }
        return false;
    }
    static linkHandlerSetting() {
        if (!linkHandlerSettingInstance) {
            linkHandlerSettingInstance =
                Common.Settings.Settings.instance().createSetting('open-link-handler', i18nString(UIStrings.auto));
        }
        return linkHandlerSettingInstance;
    }
    static registerLinkHandler(registration) {
        for (const origin of linkHandlers.keys()) {
            const existingHandler = linkHandlers.get(origin);
            if (existingHandler?.scheme === registration.scheme) {
                const schemeString = registration.scheme ? `scheme '${registration.scheme}'` : 'all schemes';
                Common.Console.Console.instance().warn(`DevTools extension '${registration.title}' registered with setOpenResourceHandler for ${schemeString}, which is already registered by '${existingHandler?.title}'. This can lead to unexpected results.`);
            }
        }
        linkHandlers.set(registration.origin, registration);
        LinkHandlerSettingUI.instance().update();
    }
    static unregisterLinkHandler(registration) {
        const { origin } = registration;
        linkHandlers.delete(origin);
        LinkHandlerSettingUI.instance().update();
    }
    static isRegisteredLinkHandlerScheme(scheme) {
        return linkHandlers.values().some(r => r.scheme === scheme);
    }
    // The primary filter implementation for the openResourceHandlers. Returns false
    // if the handler is NOT supposed to handle the `url`. Usually, this happens if
    // a handler has registered for a particular `scheme` and the scheme for that url
    // does not match. If no openResourceScheme is provided, it means the handler is
    // interested in all urls (except those handled by scheme-specific handlers, see
    // otherSchemeRegistrations).
    static shouldHandleOpenResource(openResourceScheme, url, otherSchemeRegistrations) {
        // If this is a scheme-specific handler, make sure the registered scheme is
        // present in the url.
        if (openResourceScheme) {
            return url.startsWith(openResourceScheme);
        }
        // Global handlers (that register for no scheme) can handle all urls, with the
        // exception of urls that scheme-specific handlers have registered for.
        const scheme = URL.parse(url)?.protocol || '';
        return !otherSchemeRegistrations.has(scheme);
    }
    static uiLocation(link) {
        return Linkifier.linkInfo(link)?.uiLocation ?? null;
    }
    /**
     * Returns the frame or worker to attribute opening `info`'s URL in a new tab to: the one it was linkified for,
     * if given; the one that the network request it reveals belongs to; or the one that the source it points at
     * was loaded by. A URL that merely matches some resource of the page is not attributed to that resource's
     * frame: where the text came from matters, not what it happens to spell.
     */
    static initiatorIdForLink(info) {
        if (info.initiatorId) {
            return typeof info.initiatorId === 'function' ? info.initiatorId() : info.initiatorId;
        }
        if (info.revealable instanceof SDK.NetworkRequest.NetworkRequest) {
            return openInNewTabInitiatorId(info.revealable);
        }
        if (info.uiLocation) {
            return openInNewTabInitiatorId(info.uiLocation.uiSourceCode);
        }
        return undefined;
    }
    static linkActions(info) {
        const result = [];
        if (!info) {
            return result;
        }
        let url = Platform.DevToolsPath.EmptyUrlString;
        let uiLocation = null;
        if (info.uiLocation) {
            uiLocation = info.uiLocation;
            url = uiLocation.uiSourceCode.contentURL();
        }
        else if (info.url) {
            url = info.url;
            const uiSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(url) ||
                Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(Common.ParsedURL.ParsedURL.urlWithoutHash(url));
            uiLocation = uiSourceCode ? uiSourceCode.uiLocation(info.lineNumber || 0, info.columnNumber || 0) : null;
        }
        const resource = url ? Bindings.ResourceUtils.resourceForURL(url) : null;
        const contentProvider = uiLocation ? uiLocation.uiSourceCode : resource;
        const revealable = info.revealable || uiLocation || resource;
        if (revealable) {
            const destination = Common.Revealer.revealDestination(revealable);
            result.push({
                section: 'reveal',
                title: destination ? i18nString(UIStrings.revealInS, { PH1: destination }) : i18nString(UIStrings.reveal),
                jslogContext: 'reveal',
                handler: () => Common.Revealer.reveal(revealable),
            });
        }
        const contentProviderOrUrl = contentProvider || url;
        const lineNumber = uiLocation ? uiLocation.lineNumber : info.lineNumber || 0;
        const columnNumber = uiLocation ? uiLocation.columnNumber : info.columnNumber || 0;
        // Build the set of schemes that the currently registered extensions handle
        // (not counting ones that are scheme-agnostic).
        const specificSchemeHandlers = new Set();
        for (const registration of linkHandlers.values()) {
            if (registration.scheme) {
                specificSchemeHandlers.add(registration.scheme);
            }
        }
        for (const registration of linkHandlers.values().filter(r => r.handler)) {
            const { title, origin, handler, shouldHandleOpenResource } = registration;
            if (url && !shouldHandleOpenResource(url, specificSchemeHandlers)) {
                continue;
            }
            const action = {
                section: 'reveal',
                title: i18nString(UIStrings.openUsingS, { PH1: title }),
                jslogContext: 'open-using',
                handler: handler.bind(null, contentProviderOrUrl, lineNumber, columnNumber),
            };
            if (origin === Linkifier.linkHandlerSetting().get()) {
                result.unshift(action);
            }
            else {
                result.push(action);
            }
        }
        if (resource || info.url) {
            // Only allow opening privileged URLs in a new tab when explicitly permitted via `allowPrivileged`.
            if (!Common.ParsedURL.isPrivilegedScheme(url) || info.allowPrivileged) {
                result.push({
                    section: 'reveal',
                    title: UI.UIUtils.openLinkExternallyLabel(),
                    jslogContext: 'open-in-new-tab',
                    handler: () => UIHelpers.openInNewTab(url, info.allowPrivileged, Linkifier.initiatorIdForLink(info)),
                });
            }
            result.push({
                section: 'clipboard',
                title: UI.UIUtils.copyLinkAddressLabel(),
                jslogContext: 'copy-link-address',
                handler: () => Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(url),
            });
        }
        if (uiLocation?.uiSourceCode) {
            const contentProvider = uiLocation.uiSourceCode;
            result.push({
                section: 'clipboard',
                title: UI.UIUtils.copyFileNameLabel(),
                jslogContext: 'copy-file-name',
                handler: () => Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(contentProvider.displayName()),
            });
        }
        return result;
    }
}
export var LinkDecorator;
(function (LinkDecorator) {
    let Events;
    (function (Events) {
        Events["LINK_ICON_CHANGED"] = "LinkIconChanged";
    })(Events = LinkDecorator.Events || (LinkDecorator.Events = {}));
})(LinkDecorator || (LinkDecorator = {}));
export class LinkContextMenuProvider {
    appendApplicableItems(_event, contextMenu, target) {
        let targetNode = target;
        while (targetNode && !infoByAnchor.get(targetNode)) {
            targetNode = targetNode.parentNodeOrShadowHost();
        }
        const link = targetNode;
        const linkInfo = Linkifier.linkInfo(link);
        if (!linkInfo) {
            return;
        }
        const actions = Linkifier.linkActions(linkInfo);
        for (const action of actions) {
            contextMenu.section(action.section).appendItem(action.title, action.handler, { jslogContext: action.jslogContext });
        }
    }
}
let linkHandlerSettingUIInstance;
export class LinkHandlerSettingUI {
    element;
    constructor() {
        this.element = document.createElement('select');
        this.element.addEventListener('change', this.onChange.bind(this), false);
        this.update();
    }
    static instance(opts = { forceNew: null }) {
        const { forceNew } = opts;
        if (!linkHandlerSettingUIInstance || forceNew) {
            linkHandlerSettingUIInstance = new LinkHandlerSettingUI();
        }
        return linkHandlerSettingUIInstance;
    }
    update() {
        this.element.removeChildren();
        // Populate the dropdown with extension origins. The first option is the
        // special "Auto" value which is not a real origin.
        const origins = [...linkHandlers.keys()];
        origins.unshift(i18nString(UIStrings.auto));
        for (const origin of origins) {
            const option = document.createElement('option');
            const registration = linkHandlers.get(origin);
            // If the origin has a registered handler, display its user-friendly title.
            // Otherwise, fallback to the origin string itself (e.g. for the "Auto" option).
            option.textContent = registration === undefined ? origin : registration.title;
            option.value = origin;
            option.selected = origin === Linkifier.linkHandlerSetting().get();
            this.element.appendChild(option);
        }
        this.element.disabled = origins.length <= 1;
    }
    onChange(event) {
        if (!event.target) {
            return;
        }
        const value = event.target.value;
        Linkifier.linkHandlerSetting().set(value);
    }
    settingElement() {
        const p = document.createElement('p');
        p.classList.add('settings-select');
        const label = p.createChild('label');
        label.textContent = i18nString(UIStrings.linkHandling);
        UI.ARIAUtils.bindLabelToControl(label, this.element);
        p.appendChild(this.element);
        return p;
    }
}
let listeningToNewEvents = false;
function listenForNewComponentLinkifierEvents() {
    if (listeningToNewEvents) {
        return;
    }
    listeningToNewEvents = true;
    window.addEventListener('linkifieractivated', function (event) {
        const eventWithData = event;
        Linkifier.handleClickFromNewComponentLand(eventWithData.data);
    });
}
listenForNewComponentLinkifierEvents();
export class ContentProviderContextMenuProvider {
    appendApplicableItems(_event, contextMenu, contentProvider) {
        const contentUrl = contentProvider.contentURL();
        if (!contentUrl) {
            return;
        }
        if (!Common.ParsedURL.isPrivilegedScheme(contentUrl)) {
            contextMenu.revealSection().appendItem(UI.UIUtils.openLinkExternallyLabel(), () => UIHelpers.openInNewTab(contentUrl.endsWith(':formatted') ?
                Common.ParsedURL.ParsedURL.slice(contentUrl, 0, contentUrl.lastIndexOf(':')) :
                contentUrl, 
            /* allowPrivileged= */ false, openInNewTabInitiatorId(contentProvider)), { jslogContext: 'open-in-new-tab' });
        }
        for (const origin of linkHandlers.keys()) {
            const registration = linkHandlers.get(origin);
            if (!registration) {
                continue;
            }
            const { title } = registration;
            contextMenu.revealSection().appendItem(i18nString(UIStrings.openUsingS, { PH1: title }), registration.handler.bind(null, contentProvider, 0), { jslogContext: 'open-using' });
        }
        if (contentProvider instanceof SDK.NetworkRequest.NetworkRequest) {
            return;
        }
        contextMenu.clipboardSection().appendItem(UI.UIUtils.copyLinkAddressLabel(), () => Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(contentUrl), { jslogContext: 'copy-link-address' });
        // TODO(bmeurer): `displayName` should be an accessor/data property consistently.
        if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
            contextMenu.clipboardSection().appendItem(UI.UIUtils.copyFileNameLabel(), () => Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(contentProvider.displayName()), { jslogContext: 'copy-file-name' });
        }
        else {
            contextMenu.clipboardSection().appendItem(UI.UIUtils.copyFileNameLabel(), () => Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(contentProvider.displayName), { jslogContext: 'copy-file-name' });
        }
    }
}
/**
 * Returns the {@link OpenInNewTabInitiatorId} for a URL that came from `source`: the frame that `source` belongs
 * to, or the worker that it belongs to when there is no frame, if DevTools knows that unambiguously. Returns
 * `undefined` otherwise, in which case the browser attributes the navigation to an opaque origin. A request,
 * resource or execution context is not attributed to its frame once the frame has navigated away from the
 * document it belongs to, or once the target that `source` came from no longer tracks the frame (see
 * {@link frameIdUnlessNavigatedSince}).
 */
export function openInNewTabInitiatorId(source) {
    if (source instanceof SDK.NetworkRequest.NetworkRequest) {
        if (source.frameId) {
            return frameIdUnlessNavigatedSince(source.frameId, source.loaderId, SDK.ResourceTreeModel.ResourceTreeModel.frameForRequest(source));
        }
        return workerTargetId(SDK.NetworkManager.NetworkManager.forRequest(source)?.target());
    }
    if (source instanceof SDK.Resource.Resource) {
        return source.frameId ? frameIdUnlessNavigatedSince(source.frameId, source.loaderId, source.frame()) : undefined;
    }
    if (source instanceof SDK.RuntimeModel.ExecutionContext) {
        if (source.target().isDisposed()) {
            // No context events are dispatched for a target that is detached, e.g. because its frame navigated into
            // another process, so the context lingering in its model does not mean that its document is still there.
            return undefined;
        }
        return source.frameId ?? workerTargetId(source.target());
    }
    if (source instanceof Workspace.UISourceCode.UISourceCode) {
        const frames = Bindings.NetworkProject.NetworkProject.framesForUISourceCode(source);
        if (frames.length === 1) {
            return frames[0].id;
        }
        if (frames.length > 1) {
            // Loaded by several frames, which may not all be same-origin; whichever of them the link was created for
            // is unknown by now.
            return undefined;
        }
        return workerTargetId(Bindings.NetworkProject.NetworkProject.targetForUISourceCode(source));
    }
    return undefined;
}
/**
 * Returns `frameId` unless `frame`, the frame with that id as the target that the request or resource came from
 * knows it, has navigated since the document identified by `loaderId` was in it. A frame keeps its id across
 * navigations, so a request or resource of a previous document must not be attributed to the document that the
 * frame shows now. A frame that navigates into another process moves to another target, which its old target
 * only learns of by the frame being detached (`frame` is `null`) or by being disposed itself (still knowing the
 * frame as it was): either way, the frame no longer shows the document.
 */
function frameIdUnlessNavigatedSince(frameId, loaderId, frame) {
    if (!frame || frame.resourceTreeModel().target().isDisposed() || (loaderId && frame.loaderId !== loaderId)) {
        return undefined;
    }
    return frameId;
}
/**
 * Returns the id of `target` if it is a worker (or worklet), which has an origin but no frame. A frame target is
 * never used as a fallback: its id stands for its main frame, which may not be where a URL came from.
 */
function workerTargetId(target) {
    switch (target?.type()) {
        case SDK.Target.Type.Worker:
        case SDK.Target.Type.SHARED_WORKER:
        case SDK.Target.Type.ServiceWorker:
        case SDK.Target.Type.WORKLET:
        case SDK.Target.Type.AUCTION_WORKLET: {
            const id = target.id();
            // 'main' is the frontend's placeholder for a root target that it did not learn the id of; the browser does
            // not know it by that name.
            return id === 'main' ? undefined : id;
        }
        default:
            return undefined;
    }
}
export var Events;
(function (Events) {
    Events["LIVE_LOCATION_UPDATED"] = "liveLocationUpdated";
})(Events || (Events = {}));
export const DEFAULT_SCRIPT_LOCATION_VIEW = (input, _output, target) => {
    render(html `${input.linkifier.linkifyScriptLocation(input.target ?? null, input.scriptId ?? null, input.sourceURL, input.lineNumber, input.options)}`, target);
};
export class ScriptLocationLink extends UI.Widget.Widget {
    target;
    scriptId;
    sourceURL = '';
    lineNumber;
    options;
    linkifier = new Linkifier();
    #disposed = false;
    #view;
    constructor(element, view = DEFAULT_SCRIPT_LOCATION_VIEW) {
        super(element);
        this.#view = view;
    }
    wasShown() {
        super.wasShown();
        if (this.#disposed) {
            this.linkifier = new Linkifier();
            this.#disposed = false;
            this.requestUpdate();
        }
    }
    performUpdate() {
        this.#view(this, undefined, this.contentElement);
    }
    onDetach() {
        this.linkifier.dispose();
        this.#disposed = true;
    }
}
//# sourceMappingURL=Linkifier.js.map