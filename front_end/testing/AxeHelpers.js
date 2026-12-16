// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../third_party/axe-core/axe.js';
// These rules are disabled for one or more of the following reasons:
// * The rule is slow enough to cause flaky timeouts.
// * The rule has known issues.
// * The rule is low value so we disable it to improve overall test time.
export const DISABLED_RULES = {
    // Slow rules:
    // https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#section-4-performance
    // https://github.com/dequelabs/axe-core/pull/1503
    'aria-hidden-focus': {
        enabled: false,
    },
    'aria-input-field-name': {
        enabled: false,
    },
    'aria-toggle-field-name': {
        enabled: false,
    },
    'color-contrast': {
        enabled: false,
    },
    'image-redundant-alt': {
        enabled: false,
    },
    // Rules with issues:
    // https://github.com/dequelabs/axe-core/issues/1444
    'aria-required-children': {
        enabled: false,
    },
    // Low value rules:
    'aria-allowed-role': {
        enabled: false,
    },
    'aria-dpub-role-fallback': {
        enabled: false,
    },
    'audio-caption': {
        enabled: false,
    },
    blink: {
        enabled: false,
    },
    'form-field-multiple-labels': {
        enabled: false,
    },
    'frame-tested': {
        enabled: false,
    },
    'html-has-lang': {
        enabled: false,
    },
    'html-lang-valid': {
        enabled: false,
    },
    'html-xml-lang-mismatch': {
        enabled: false,
    },
    'landmark-banner-is-top-level': {
        enabled: false,
    },
    'landmark-complementary-is-top-level': {
        enabled: false,
    },
    'landmark-contentinfo-is-top-level': {
        enabled: false,
    },
    'landmark-main-is-top-level': {
        enabled: false,
    },
    'landmark-no-duplicate-banner': {
        enabled: false,
    },
    'landmark-no-duplicate-contentinfo': {
        enabled: false,
    },
    'landmark-one-main': {
        enabled: false,
    },
    'landmark-unique': {
        enabled: false,
    },
    marquee: {
        enabled: false,
    },
    'meta-refresh': {
        enabled: false,
    },
    'meta-viewport': {
        enabled: false,
    },
    'meta-viewport-large': {
        enabled: false,
    },
    'object-alt': {
        enabled: false,
    },
    'page-has-heading-one': {
        enabled: false,
    },
    'scrollable-region-focusable': {
        enabled: false,
    },
    'video-caption': {
        enabled: false,
    },
    'video-description': {
        enabled: false,
    },
    'valid-lang': {
        enabled: false,
    },
};
export const DEFAULT_CONFIG = {
    checks: [
        // Any attribute included in the options array will be
        // ignored by the 'aria-valid-attr' rule.
        // axe-core supports aria-description, but the bundled version does not.
        // Remove this exception once the bundled version supports aria-description.
        // See: https://github.com/dequelabs/axe-core/issues/3121
        { id: 'aria-valid-attr', options: ['aria-description'] },
    ],
    runOnly: { type: 'tags', values: { include: ['wcag2a', 'best-practice'], exclude: ['experimental'] } },
};
export async function getAxeViolations(element, rules) {
    const axeInstance = globalThis.axe;
    if (!axeInstance) {
        throw new Error('axe-core is not loaded.');
    }
    // Modern axe-core supports WAI-ARIA 1.1 global `aria-details` as an idref
    // (used by `<devtools-tooltip variant="rich">`), but the bundled v3.3.2
    // marks it unsupported without an idref type. Remove once axe-core is updated.
    const lookupTable = axeInstance.commons?.aria?.lookupTable;
    if (lookupTable) {
        lookupTable.attributes['aria-details'] = { type: 'idref', allowEmpty: true, unsupported: false };
        if (!lookupTable.globalAttributes.includes('aria-details')) {
            lookupTable.globalAttributes.push('aria-details');
        }
    }
    axeInstance.configure({ ...DEFAULT_CONFIG });
    const target = element instanceof ShadowRoot ? element.host : element;
    const results = await axeInstance.run(target, { elementRef: true, rules: { ...DISABLED_RULES, ...rules } });
    return results.violations.map(violation => ({
        ruleId: violation.id,
        ruleDescription: violation.description,
        impact: violation.impact,
        failedNodes: violation.nodes.map(node => ({
            target: node.target,
            html: node.html,
            failureSummary: node.failureSummary,
            element: node.element,
        })),
    }));
}
/**
 * `DISABLED_RULES` entries that the opt-in `--audit-a11y` mode re-enables.
 *
 * Measured with `--audit-a11y` on ~2.1k audited tests in 10 panel/ui directories (b/592168006):
 * - `aria-toggle-field-name`: no violations and negligible cost, so it is enabled.
 * - `aria-input-field-name`: ~135 tests flag unnamed text prompts, suggest boxes and
 *   CodeMirror editors. These are real issues, but too many to enable by default. Opt in per
 *   test with `{auditA11y: {rules: {'aria-input-field-name': {enabled: true}}}}`.
 * - `aria-required-children`: ~70 tests fail because the bundled axe-core 3.3.2 does not see
 *   owned children rendered through slots or across shadow roots, so it stays disabled.
 * - `color-contrast`, `scrollable-region-focusable`, `aria-hidden-focus` and
 *   `aria-allowed-role` each flag dozens to hundreds of tests and stay disabled.
 */
export const A11Y_AUDIT_RULE_OVERRIDES = {
    'aria-toggle-field-name': { enabled: true },
};
let requestedAudit = null;
/** Returns whether `./dt test --audit-a11y` enabled auditing for every unit test. */
export function isA11yAuditEnabled() {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    const karma = globalThis.__karma__;
    return karma?.config?.auditA11y === true;
}
/**
 * Asks the root `afterEach` hook to audit the test DOM of the current test before teardown,
 * even without `--audit-a11y`. Called by `renderElementIntoDOM(el, {auditA11y: true})`.
 */
export function requestA11yAudit(options = {}) {
    requestedAudit = { rules: { ...requestedAudit?.rules, ...options.rules } };
}
/** Returns and clears the audit requested for the current test, if any. */
export function takeRequestedA11yAudit() {
    const audit = requestedAudit;
    requestedAudit = null;
    return audit;
}
const MAX_HTML_LENGTH = 200;
/** Formats axe violations as a readable, stable multi-line message. */
export function formatAxeViolations(violations) {
    const nodeCount = violations.reduce((sum, violation) => sum + violation.failedNodes.length, 0);
    const lines = [`axe found ${violations.length} accessibility violation(s) on ${nodeCount} node(s):`];
    for (const violation of violations) {
        lines.push(`  [${violation.impact ?? 'unknown'}] ${violation.ruleId}: ${violation.ruleDescription}`);
        for (const node of violation.failedNodes) {
            const html = node.html.length > MAX_HTML_LENGTH ? `${node.html.slice(0, MAX_HTML_LENGTH)}…` : node.html;
            lines.push(`    ${node.target.join(' >>> ')}: ${html}`);
            if (node.failureSummary) {
                lines.push(...node.failureSummary.split('\n').map(line => `      ${line.trim()}`));
            }
        }
    }
    return lines.join('\n');
}
/**
 * Runs axe with the `--audit-a11y` rule set on each element and throws an `Error` listing every
 * violation. Disconnected elements are skipped.
 */
export async function assertNoAxeViolations(elements, options = {}) {
    const violations = [];
    const list = elements instanceof Element || elements instanceof ShadowRoot ? [elements] : elements;
    for (const element of list) {
        const root = element instanceof ShadowRoot ? element.host : element;
        if (!root.isConnected) {
            continue;
        }
        const found = await getAxeViolations(element, { ...A11Y_AUDIT_RULE_OVERRIDES, ...options.rules });
        violations.push(...filterKnownAxeFalsePositives(found, root));
    }
    if (violations.length > 0) {
        throw new Error(formatAxeViolations(violations));
    }
}
function composedParent(element) {
    if (element.assignedSlot) {
        return element.assignedSlot;
    }
    if (element.parentElement) {
        return element.parentElement;
    }
    const root = element.getRootNode();
    return root instanceof ShadowRoot ? root.host : null;
}
const SEMANTIC_CONTAINERS = new Set(['UL', 'OL', 'MENU', 'TABLE', 'SELECT', 'DATALIST']);
/** Whether `element` has a role-bearing ancestor up to and including `auditedRoot`. */
function hasSemanticAncestor(element, auditedRoot) {
    if (element === auditedRoot) {
        return false;
    }
    for (let node = composedParent(element); node; node = composedParent(node)) {
        if (node.hasAttribute('role') || SEMANTIC_CONTAINERS.has(node.tagName)) {
            return true;
        }
        if (node === auditedRoot) {
            break;
        }
    }
    return false;
}
/**
 * Drops violations that only appear because unit tests render components in isolation:
 * `aria-required-parent` on an item without any role-bearing ancestor inside the audited root
 * (for example a tree element or styles section tested on its own). Items with a wrong parent
 * role, such as `role=option` inside `role=menu`, are still reported.
 */
export function filterKnownAxeFalsePositives(violations, auditedRoot) {
    const isFalsePositive = (ruleId, node) => {
        const element = node.element;
        if (!element) {
            return false;
        }
        if (ruleId === 'aria-required-parent') {
            return !hasSemanticAncestor(element, auditedRoot);
        }
        return false;
    };
    return violations
        .map(violation => ({
        ...violation,
        failedNodes: violation.failedNodes.filter(node => !isFalsePositive(violation.ruleId, node)),
    }))
        .filter(violation => violation.failedNodes.length > 0);
}
//# sourceMappingURL=AxeHelpers.js.map