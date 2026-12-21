// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as SDK from '../../../core/sdk/sdk.js';
import type * as Protocol from '../../../generated/protocol.js';
import type {FunctionHandlerOptions} from '../agents/AiAgent.js';
import type {ChangeManager} from '../ChangeManager.js';
import {
  adoptStyleSheetInShadowRoot,
  removeInlineStyleProperties,
  type SanitizedStyleChanges,
  sanitizeStyleChanges,
} from '../DOMHelpers.js';
import {ExtensionScope} from '../ExtensionScope.js';
import {AI_ASSISTANCE_CSS_CLASS_NAME} from '../injected.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  isOriginAllowedByLock,
  type OriginLockCapability,
  PermissionPrompt,
  type StepAction,
  type StyleMutationCapability,
  type TargetCapability,
  type ToolArgs,
  ToolName,
} from './Tool.js';

export interface StylePropertyChange {
  name: string;
  value: string;
}

export interface SetElementStylesArgs extends ToolArgs {
  elements: number[];
  styleProperties: StylePropertyChange[];
  explanation: string;
}

interface PreparedStyleChange {
  resolvedNode: SDK.DOMModel.DOMNode;
  cssModel: SDK.CSSModel.CSSModel;
  frameId: Protocol.Page.FrameId;
  selector: string;
  sanitized: SanitizedStyleChanges;
}

/**
 * V2 SDK-based equivalent of the page-injected `setElementStyles` function
 * used by V1 `StylingAgent` (see `injected.ts` and
 * `ExtensionScope#bindingCalled`, tracked for removal in b/581814240).
 *
 * This tool is designed to be behaviorally identical to the V1 `execJs`
 * implementation—computing the element selector, sanitizing declarations,
 * assigning an `ai-style-change-<id>` class, stripping overridden inline
 * styles, registering the rule in `ChangeManager`, and adopting the stylesheet
 * in any enclosing `ShadowRoot`—while operating through `DOMModel`, `CSSModel`,
 * and `ChangeManager` without `execJs` or an `ExtensionScope` isolated world.
 * Any behavioral changes here must stay in sync with V1 until b/581814240
 * lands.
 */
export class SetElementStylesTool implements DataTool<
    SetElementStylesArgs, string, BaseToolCapability&TargetCapability&OriginLockCapability&StyleMutationCapability> {
  readonly name: ToolName = ToolName.SET_ELEMENT_STYLES;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Applies CSS style declarations to one or more elements on the inspected page identified by their backend node IDs (uids). Only call this tool when the user asks to change, fix, or preview CSS styles live—never on diagnostic ("why") or how-to ("how do I" / "how can I") queries or to speculatively test hypotheses. Prefer this tool over executeJavaScript whenever modifying CSS styles.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof SetElementStylesArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: '',
    nullable: false,
    properties: {
      explanation: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'Explain why you want to apply these style changes to the elements.',
        nullable: false,
      },
      elements: {
        type: Host.AidaClient.ParametersTypes.ARRAY,
        description:
            'A list of element uids (backend node IDs) to apply the styles to. These are numbers, not CSS selectors.',
        nullable: false,
        items: {
          type: Host.AidaClient.ParametersTypes.INTEGER,
          description: 'An element uid.',
        },
      },
      styleProperties: {
        type: Host.AidaClient.ParametersTypes.ARRAY,
        description:
            'One or more CSS style declarations (property name and value pairs) to apply to the specified elements.',
        nullable: false,
        items: {
          type: Host.AidaClient.ParametersTypes.OBJECT,
          description: 'A CSS property name and value pair.',
          properties: {
            name: {
              type: Host.AidaClient.ParametersTypes.STRING,
              description:
                  'The CSS property name in kebab-case (for example, \'background-color\' or \'justify-content\').',
              nullable: false,
            },
            value: {
              type: Host.AidaClient.ParametersTypes.STRING,
              description: 'The CSS property value to set (for example, \'flex\' or \'16px\').',
              nullable: false,
            },
          },
          required: ['name', 'value'],
        },
      },
    },
    required: ['explanation', 'elements', 'styleProperties'],
  };

  displayInfoFromArgs(params: SetElementStylesArgs): {
    title: string,
    thought: string,
    action: StepAction,
  } {
    const styles = Object.fromEntries(params.styleProperties?.map(p => [p.name, p.value]) ?? []);
    return {
      title: 'Applying style changes',
      thought: params.explanation,
      action: {kind: 'call', code: `setElementStyles(${JSON.stringify(params.elements)}, ${JSON.stringify(styles)})`},
    };
  }

  /**
   * Handles applying CSS style declarations to specified elements.
   *
   * Resolves element backend node IDs using the primary page target, verifies
   * security origin locks, sanitizes CSS declarations, and registers style
   * rules via ChangeManager and DOM/CSS SDK models.
   */
  async handler(
      params: SetElementStylesArgs,
      context: BaseToolCapability&TargetCapability&OriginLockCapability&StyleMutationCapability,
      _options?: FunctionHandlerOptions,
      ): Promise<DataHandlerResult<string>> {
    const target = context.getTarget();
    if (!target) {
      return {error: 'Error: Could not find the inspected page.'};
    }

    if (!params.elements?.length) {
      return {error: 'Error: No elements provided.'};
    }

    if (!params.styleProperties?.length) {
      return {error: 'Error: No style properties provided.'};
    }

    const styles = Object.fromEntries(params.styleProperties.map(p => [p.name, p.value]));

    const maybeResolvedNodes = await Promise.all(
        params.elements.map(
            uid => new SDK.DOMModel.DeferredDOMNode(target, uid as Protocol.DOM.BackendNodeId).resolvePromise()),
    );
    const resolvedNodes: SDK.DOMModel.DOMNode[] = [];
    for (let i = 0; i < params.elements.length; i++) {
      const resolved = maybeResolvedNodes[i];
      if (!resolved) {
        return {error: 'Error: Could not find the element with uid=' + params.elements[i]};
      }
      if (!isOriginAllowedByLock(context.getOriginLock(), resolved.securityOrigin())) {
        return {error: 'Error: Node does not belong to the current origin.'};
      }
      resolvedNodes.push(resolved);
    }

    const preparedNodes: PreparedStyleChange[] = [];
    try {
      // Validate frame availability and sanitize CSS declarations for all target
      // nodes before mutating any node so multi-element errors do not leave
      // partial live style modifications behind.
      for (const resolvedNode of resolvedNodes) {
        const prepared = await this.#prepareStyleChangesForNode(resolvedNode, styles);
        if ('error' in prepared) {
          return prepared;
        }
        preparedNodes.push(prepared);
      }
      for (const prepared of preparedNodes) {
        if (!isOriginAllowedByLock(context.getOriginLock(), prepared.resolvedNode.securityOrigin())) {
          return {error: 'Error: Node does not belong to the current origin.'};
        }
      }
      for (const prepared of preparedNodes) {
        if (!isOriginAllowedByLock(context.getOriginLock(), prepared.resolvedNode.securityOrigin())) {
          return {error: 'Error: Node does not belong to the current origin.'};
        }
        await this.#applyPreparedStyleChanges(prepared, context.changeManager);
      }
    } catch (error) {
      return {
        error: error instanceof Error ? `Error: ${error.message}` : 'Error: Failed to apply element styles.',
      };
    }

    const ignored = this.#describeIgnored(
        [...new Set(preparedNodes.flatMap(p => p.sanitized.invalid))],
        [...new Set(preparedNodes.flatMap(p => p.sanitized.disallowed))],
    );
    if (!ignored) {
      return {result: 'Successfully updated styles.'};
    }
    return {
      result: `Successfully updated styles (${
              [...new Set(preparedNodes.flatMap(p => Object.keys(p.sanitized.styles)))].join(', ')}). ${ignored}`,
    };
  }

  #describeIgnored(invalid: string[], disallowed: string[]): string {
    const sentences: string[] = [];
    if (invalid.length > 0) {
      sentences.push(`Ignored invalid CSS property names or values: ${invalid.join(', ')}.`);
    }
    if (disallowed.length > 0) {
      sentences.push(
          `Ignored disallowed values containing url(), image-set(), src(), backslash escapes, or /* comments: ${
              disallowed.join(', ')}.`);
    }
    return sentences.join(' ');
  }

  /**
   * Resolves the target frame, selector, and sanitized CSS declarations for a
   * single DOMNode without mutating the page.
   */
  async #prepareStyleChangesForNode(
      resolvedNode: SDK.DOMModel.DOMNode,
      styles: Record<string, string>,
      ): Promise<{error: string}|PreparedStyleChange> {
    const domModel = resolvedNode.domModel();
    const cssModel = domModel.cssModel();
    const frameId =
        resolvedNode.frameId() ?? domModel.target().model(SDK.ResourceTreeModel.ResourceTreeModel)?.mainFrame?.id;
    if (!frameId) {
      return {error: 'Error: Main frame is not found for applying styles.'};
    }

    // Prefer extracting a selector from the element's existing matched CSS
    // rules rather than a generic tag/class fallback so the injected nested
    // rule (`selector&`) matches the specificity context of the element's
    // primary existing rule.
    let matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles|null = null;
    try {
      matchedStyles = await cssModel.getMatchedStyles(resolvedNode.id);
    } catch {
      // Leave matchedStyles as null so getSelectorForElement falls back to a
      // simple tag/id/class selector (`getSelectorForNode`).
    }
    const selector = ExtensionScope.getSelectorForElement(resolvedNode, matchedStyles);

    const sanitized = await sanitizeStyleChanges(selector, styles);
    if (Object.keys(sanitized.styles).length === 0) {
      return {
        error: 'Error: No styles were applied. ' + this.#describeIgnored(sanitized.invalid, sanitized.disallowed),
      };
    }

    return {resolvedNode, cssModel, frameId, selector, sanitized};
  }

  /**
   * Applies validated style changes to a single DOMNode using the same steps as
   * `setElementStyles` (`injected.ts`) and `ExtensionScope#bindingCalled`.
   */
  async #applyPreparedStyleChanges(
      prepared: PreparedStyleChange,
      changeManager: ChangeManager,
      ): Promise<void> {
    const {resolvedNode, cssModel, frameId, selector, sanitized} = prepared;
    const sanitizedStyles = sanitized.styles;

    // Reuse an existing AI style class if present to prevent appending
    // duplicates on successive tool calls against the same element.
    const existingClasses = (resolvedNode.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
    let className = existingClasses.find(cls => cls.startsWith(`${AI_ASSISTANCE_CSS_CLASS_NAME}-`));
    if (!className) {
      className = `${AI_ASSISTANCE_CSS_CLASS_NAME}-${resolvedNode.backendNodeId()}`;
      await resolvedNode.setAttributeValuePromise('class', [...existingClasses, className].join(' '));
    }

    // Inline styles have higher specificity than the stylesheet rules injected
    // by ChangeManager. Remove any inline properties being modified so the new
    // rules take effect.
    const inlineStyle = resolvedNode.getAttribute('style');
    if (inlineStyle) {
      const updatedInlineStyle = removeInlineStyleProperties(inlineStyle, sanitizedStyles);
      if (updatedInlineStyle !== inlineStyle) {
        await resolvedNode.setAttributeValuePromise('style', updatedInlineStyle);
      }
    }

    const styleChanges = await changeManager.addChange(cssModel, frameId, {
      selector,
      className,
      styles: sanitizedStyles,
    });

    // ChangeManager registers rules in the document-level inspector stylesheet,
    // which does not penetrate Shadow DOM. When the target element is inside a
    // shadow tree, adopt the generated stylesheet onto its enclosing ShadowRoot.
    if (resolvedNode.isInShadowTree()) {
      const remoteObject = await resolvedNode.resolveToObject('');
      if (remoteObject) {
        try {
          await remoteObject.callFunction(adoptStyleSheetInShadowRoot, [
            {value: AI_ASSISTANCE_CSS_CLASS_NAME},
            {value: styleChanges},
          ]);
        } finally {
          remoteObject.release();
        }
      }
    }
  }
}
