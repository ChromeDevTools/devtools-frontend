import '../third_party/axe-core/axe.js';
export declare const DISABLED_RULES: Record<string, {
    enabled: boolean;
}>;
export interface AxeConfig {
    checks: Array<{
        id: string;
        options: string[];
    }>;
    runOnly: {
        type: string;
        values: {
            include: string[];
            exclude: string[];
        };
    };
}
export declare const DEFAULT_CONFIG: AxeConfig;
export interface AxeFailedNode {
    target: string[];
    html: string;
    failureSummary?: string;
    /** The failing element itself. */
    element?: Element;
}
export interface AxeViolation {
    ruleId: string;
    ruleDescription: string;
    impact?: string;
    failedNodes: AxeFailedNode[];
}
export declare function getAxeViolations(element: Element | ShadowRoot, rules?: Record<string, {
    enabled: boolean;
}>): Promise<AxeViolation[]>;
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
export declare const A11Y_AUDIT_RULE_OVERRIDES: Readonly<Record<string, {
    enabled: boolean;
}>>;
export interface A11yAuditOptions {
    /** Extra axe rule overrides, applied after `DISABLED_RULES` and `A11Y_AUDIT_RULE_OVERRIDES`. */
    rules?: Record<string, {
        enabled: boolean;
    }>;
}
/** Returns whether `./dt test --audit-a11y` enabled auditing for every unit test. */
export declare function isA11yAuditEnabled(): boolean;
/**
 * Asks the root `afterEach` hook to audit the test DOM of the current test before teardown,
 * even without `--audit-a11y`. Called by `renderElementIntoDOM(el, {auditA11y: true})`.
 */
export declare function requestA11yAudit(options?: A11yAuditOptions): void;
/** Returns and clears the audit requested for the current test, if any. */
export declare function takeRequestedA11yAudit(): A11yAuditOptions | null;
/** Formats axe violations as a readable, stable multi-line message. */
export declare function formatAxeViolations(violations: readonly AxeViolation[]): string;
/**
 * Runs axe with the `--audit-a11y` rule set on each element and throws an `Error` listing every
 * violation. Disconnected elements are skipped.
 */
export declare function assertNoAxeViolations(elements: Element | ShadowRoot | ReadonlyArray<Element | ShadowRoot>, options?: A11yAuditOptions): Promise<void>;
/**
 * Drops violations that only appear because unit tests render components in isolation:
 * `aria-required-parent` on an item without any role-bearing ancestor inside the audited root
 * (for example a tree element or styles section tested on its own). Items with a wrong parent
 * role, such as `role=option` inside `role=menu`, are still reported.
 */
export declare function filterKnownAxeFalsePositives(violations: readonly AxeViolation[], auditedRoot: Element): AxeViolation[];
