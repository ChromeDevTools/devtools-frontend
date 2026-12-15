// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';

import {getOrCreateIsolatedWorld} from './agents/ExecuteJavascript.js';
import type {ChangeManager} from './ChangeManager.js';
import {sanitizeStyleChanges} from './DOMHelpers.js';
import {
  AI_ASSISTANCE_CSS_CLASS_NAME,
  type FreestyleCallbackArgs,
  FREESTYLER_BINDING_NAME,
  freestylerBinding,
  injectedFunctions,
} from './injected.js';

interface ElementContext {
  selector: string;
}

/**
 * Injects Freestyler extension functions in to the isolated world.
 */
export class ExtensionScope {
  #listeners: Array<(event: {
                      data: Protocol.Runtime.BindingCalledEvent,
                    }) => Promise<void>> = [];
  #changeManager: ChangeManager;
  #agentId: string;
  /** Don't use directly use the getter */
  #frameId?: Protocol.Page.FrameId|null;
  /** Don't use directly use the getter */
  #target?: SDK.Target.Target;

  readonly #bindingMutex = new Common.Mutex.Mutex();

  constructor(changes: ChangeManager, agentId: string, selectedNode: SDK.DOMModel.DOMNode|null) {
    this.#changeManager = changes;
    const frameId = selectedNode?.frameId();
    const target = selectedNode?.domModel().target();
    this.#agentId = agentId;
    this.#target = target;
    this.#frameId = frameId;
  }
  get target(): SDK.Target.Target {
    if (!this.#target) {
      throw new Error('Target is not found for executing code');
    }
    return this.#target;
  }

  get frameId(): Protocol.Page.FrameId {
    if (this.#frameId) {
      return this.#frameId;
    }

    const resourceTreeModel = this.target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    if (!resourceTreeModel?.mainFrame) {
      throw new Error('Main frame is not found for executing code');
    }

    return resourceTreeModel.mainFrame.id;
  }

  async install(): Promise<void> {
    const isolatedWorldContext = await getOrCreateIsolatedWorld(this.target, this.frameId);
    const runtimeModel = this.target.model(SDK.RuntimeModel.RuntimeModel);

    const handler = this.#bindingCalled.bind(this, isolatedWorldContext);
    runtimeModel?.addEventListener(SDK.RuntimeModel.Events.BindingCalled, handler);
    this.#listeners.push(handler);
    await this.target.runtimeAgent().invoke_addBinding({
      name: FREESTYLER_BINDING_NAME,
      executionContextId: isolatedWorldContext.id,
    });
    await this.#simpleEval(isolatedWorldContext, freestylerBinding);
    await this.#simpleEval(isolatedWorldContext, injectedFunctions);
  }

  async uninstall(): Promise<void> {
    const runtimeModel = this.target.model(SDK.RuntimeModel.RuntimeModel);

    for (const handler of this.#listeners) {
      runtimeModel?.removeEventListener(SDK.RuntimeModel.Events.BindingCalled, handler);
    }
    this.#listeners = [];

    await this.target.runtimeAgent().invoke_removeBinding({
      name: FREESTYLER_BINDING_NAME,
    });
  }

  #unwrapEvaluationResult(response: SDK.RuntimeModel.EvaluationResult): {
    object: SDK.RemoteObject.RemoteObject,
  } {
    if (!response) {
      throw new Error('Response is not found');
    }
    if ('error' in response) {
      throw new Error(response.error);
    }
    if (response.exceptionDetails) {
      const exceptionDescription = response.exceptionDetails.exception?.description;
      throw new Error(exceptionDescription || 'JS exception');
    }
    return response;
  }

  async #simpleEval(
      context: SDK.RuntimeModel.ExecutionContext,
      expression: string,
      ): Promise<{
    object: SDK.RemoteObject.RemoteObject,
  }> {
    const response = await context.evaluateWithSelectedFrameFallback(
        {
          expression,
          replMode: true,
          includeCommandLineAPI: false,
          returnByValue: true,
          silent: false,
          generatePreview: false,
          allowUnsafeEvalBlockedByCSP: true,
          throwOnSideEffect: false,
        },
        /* userGesture */ false,
        /* awaitPromise */ true,
    );
    return this.#unwrapEvaluationResult(response);
  }

  async #callOnContext(
      context: SDK.RuntimeModel.ExecutionContext,
      functionDeclaration: string,
      args: Protocol.Runtime.CallArgument[],
      returnByValue = true,
      ): Promise<{
    object: SDK.RemoteObject.RemoteObject,
  }> {
    const response = await context.callFunctionOn({
      functionDeclaration,
      arguments: args,
      returnByValue,
      allowUnsafeEvalBlockedByCSP: true,
      throwOnSideEffect: false,
      userGesture: false,
      awaitPromise: true,
    });
    return this.#unwrapEvaluationResult(response);
  }

  static getStyleRuleFromMatchesStyles(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles): SDK.CSSRule.CSSStyleRule
      |undefined {
    for (const style of matchedStyles.nodeStyles()) {
      // Ignore inline as we can't override them
      if (style.type === 'Inline') {
        continue;
      }

      const rule = style.parentRule;
      if (rule?.origin === Protocol.CSS.StyleSheetOrigin.UserAgent) {
        // TODO(nvitkov): this may not be true after crbug.com/40280502
        // All rule after the User Agent one are inherit
        // We can't use them to build the selector
        break;
      }
      if (rule instanceof SDK.CSSRule.CSSStyleRule) {
        if (rule.nestingSelectors?.at(0)?.includes(AI_ASSISTANCE_CSS_CLASS_NAME) ||
            rule.selectors.every(selector => selector.text.includes(AI_ASSISTANCE_CSS_CLASS_NAME))) {
          // If the rule we created was our continue to get the correct location
          continue;
        }

        return rule;
      }
    }
    return;
  }

  static getSelectorsFromStyleRule(
      styleRule: SDK.CSSRule.CSSStyleRule,
      matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      ): string {
    const selectorIndexes = matchedStyles.getMatchingSelectors(styleRule);
    // TODO: Compute the selector when nested selector is present
    const selectors =
        styleRule
            .selectors
            // Filter out only selector that apply rules
            .filter((_, index) => selectorIndexes.includes(index))
            // Ignore selector that include AI selector name
            .filter(value => !value.text.includes(AI_ASSISTANCE_CSS_CLASS_NAME))
            // specific enough this allows having selectors like `div > * > p`
            .filter(
                // Disallow star selector ending that targets any arbitrary element
                value => !value.text.endsWith('*') &&
                    // Disallow selector that contain star and don't have higher specificity
                    // Example of disallowed: `div > * > p`
                    // Example of allowed: `div > * > .header` OR `div > * > #header`
                    !(value.text.includes('*') && value.specificity?.a === 0 && value.specificity?.b === 0))
            .sort((a, b) => {
              if (!a.specificity) {
                return -1;
              }

              if (!b.specificity) {
                return 1;
              }

              if (b.specificity.a !== a.specificity.a) {
                return b.specificity.a - a.specificity.a;
              }

              if (b.specificity.b !== a.specificity.b) {
                return b.specificity.b - a.specificity.b;
              }

              return b.specificity.b - a.specificity.b;
            });

    const selector = selectors.at(0);
    if (!selector) {
      return '';
    }
    // See https://developer.mozilla.org/en-US/docs/Web/CSS/Privacy_and_the_:visited_selector
    let cssSelector = selector.text.replaceAll(':visited', '');
    // See https://www.w3.org/TR/css-nesting-1/#nest-selector
    cssSelector = cssSelector.replaceAll('&', '');

    return cssSelector.trim();
  }

  static getSelectorForNode(node: SDK.DOMModel.DOMNode): string {
    const simpleSelector = node.simpleSelector()
                               .split('.')
                               .filter(chunk => {
                                 return !chunk.startsWith(AI_ASSISTANCE_CSS_CLASS_NAME);
                               })
                               .join('.');
    // Handle the edge case where the node is DIV and the
    // only selector is the AI_ASSISTANCE_CSS_CLASS_NAME
    if (simpleSelector) {
      return simpleSelector;
    }

    // Fallback to the HTML tag
    return node.localName() || node.nodeName().toLowerCase();
  }

  /**
   * Derives a CSS selector for `node`, preferring the selector from the
   * element's primary matched CSS rule in `matchedStyles` and falling back to
   * the node's tag/id/class attributes when no matched rule selector applies.
   */
  static getSelectorForElement(
      node: SDK.DOMModel.DOMNode,
      matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles|null,
      ): string {
    if (!matchedStyles) {
      return ExtensionScope.getSelectorForNode(node);
    }
    const styleRule = ExtensionScope.getStyleRuleFromMatchesStyles(matchedStyles);
    const selector = styleRule ? ExtensionScope.getSelectorsFromStyleRule(styleRule, matchedStyles) : null;
    return selector || ExtensionScope.getSelectorForNode(node);
  }

  async #computeContextFromElement(remoteObject: SDK.RemoteObject.RemoteObject): Promise<ElementContext> {
    if (!remoteObject.objectId) {
      throw new Error('DOMModel is not found');
    }

    const cssModel = this.target.model(SDK.CSSModel.CSSModel);
    if (!cssModel) {
      throw new Error('CSSModel is not found');
    }

    const domModel = this.target.model(SDK.DOMModel.DOMModel);
    if (!domModel) {
      throw new Error('DOMModel is not found');
    }

    const node = await domModel.pushNodeToFrontend(remoteObject.objectId);
    if (!node) {
      throw new Error('Node is not found');
    }

    let matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles|null = null;
    try {
      matchedStyles = await cssModel.getMatchedStyles(node.id);
    } catch {
      // Leave matchedStyles as null so getSelectorForElement falls back to a
      // simple tag/id/class selector (`getSelectorForNode`).
    }

    return {
      selector: ExtensionScope.getSelectorForElement(node, matchedStyles),
    };
  }

  /**
   * Handles the runtime binding callback from the V1 page-injected
   * `setElementStyles` function (`injected.ts`).
   *
   * `SetElementStylesTool` (`tools/SetElementStyles.ts`) is the V2 SDK-based
   * equivalent of this flow and is designed to be behaviorally identical. Any
   * functional changes here must stay in sync with `SetElementStylesTool` until
   * V1 is removed (b/581814240).
   */
  async #bindingCalled(executionContext: SDK.RuntimeModel.ExecutionContext, event: {
    data: Protocol.Runtime.BindingCalledEvent,
  }): Promise<void> {
    const {data} = event;
    if (data.name !== FREESTYLER_BINDING_NAME || data.executionContextId !== executionContext.id) {
      return;
    }

    const id = Number(data.payload);
    if (!Number.isSafeInteger(id) || id <= 0 || String(id) !== data.payload) {
      return;
    }

    // We need to clean-up if anything fails here.
    await this.#bindingMutex.run(async () => {
      const cssModel = this.target.model(SDK.CSSModel.CSSModel);
      if (!cssModel) {
        throw new Error('CSSModel is not found');
      }

      const [args, element] = await Promise.all([
        this.#callOnContext(
            executionContext,
            'function(id) { return globalThis.freestyler.getArgs(id); }',
            [{value: id}],
            ),
        this.#callOnContext(
            executionContext,
            'function(id) { return globalThis.freestyler.getElement(id); }',
            [{value: id}],
            false,
            ),
      ]);

      const arg = JSON.parse(args.object.value) as Omit<FreestyleCallbackArgs, 'element'>;
      // @ts-expect-error RegExp.escape exist on Chrome 136 and after
      if (!arg.className.match(new RegExp(`${RegExp.escape(AI_ASSISTANCE_CSS_CLASS_NAME)}-\\d`))) {
        throw new Error('Non AI class name');
      }

      let context: ElementContext = {
        // TODO: Should this a be a *?
        selector: '',
      };
      try {
        context = await this.#computeContextFromElement(element.object);
      } catch (err) {
        console.error(err);
      } finally {
        element.object.release();
      }

      try {
        const sanitizedStyles = await this.sanitizedStyleChanges(context.selector, arg.styles);
        const styleChanges = await this.#changeManager.addChange(cssModel, this.frameId, {
          groupId: this.#agentId,
          selector: context.selector,
          className: arg.className,
          styles: sanitizedStyles,
        });
        await this.#callOnContext(
            executionContext,
            'function(id, styleChanges) { globalThis.freestyler.respond(id, styleChanges); }',
            [{value: id}, {value: styleChanges}],
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error?.message ?? '');
        await this.#callOnContext(
            executionContext,
            'function(id, message) { globalThis.freestyler.respond(id, new Error(message)); }',
            [{value: id}, {value: message}],
        );
      }
    });
  }

  async sanitizedStyleChanges(selector: string, styles: Record<string, string>): Promise<Record<string, string>> {
    const {styles: sanitizedStyles} = await sanitizeStyleChanges(selector, styles);

    if (Object.keys(sanitizedStyles).length === 0) {
      throw new Error(
          'None of the suggested CSS properties or their values for selector were considered valid by the browser\'s CSS engine. Please ensure property names are correct and values match the expected format for those properties.');
    }

    return sanitizedStyles;
  }
}
