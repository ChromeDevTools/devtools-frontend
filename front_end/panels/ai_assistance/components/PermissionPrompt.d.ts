import '../../../ui/components/markdown_view/markdown_view.js';
import '../../../ui/kit/kit.js';
import * as AiAssistanceModel from '../../../models/ai_assistance/ai_assistance.js';
import * as Lit from '../../../ui/lit/lit.js';
import type { Step } from './ChatMessage.js';
/**
 * Moves focus to the reject button of a prompt when it first appears. Must stay
 * at module level: Lit only invokes a ref callback when its identity changes,
 * so a stable function runs once per element instead of on every re-render.
 * This holds only while one element holds it at a time, and the two prompts
 * are mutually exclusive.
 */
export declare function focusOnFirstRender(element: Element | undefined): void;
/**
 * Renders backtick-delimited spans as inline `<code>` elements and leaves all
 * other tokens as plain text so page-controlled keys cannot inject Markdown.
 * Page-controlled tool names must go through `renderPageToolCall()` instead.
 */
export declare function renderApprovalDescription(description: string): Lit.LitTemplate;
/**
 * Renders a page-defined tool call with a sanitized, direction-isolated name,
 * the registering origin, and a read-only JSON arguments block.
 */
export declare function renderPageToolCall(call: AiAssistanceModel.Tool.PageToolAction): Lit.LitTemplate;
/**
 * Renders the permission prompt for a step that needs approval.
 *
 * Used only with the natural language interface
 * (`AiUtils.isNaturalLanguageInterfaceEnabled()`), where `ChatView` renders
 * it in place of the chat input. Without the flag, `ChatMessage` renders the
 * legacy Cancel / Continue buttons from `renderSideEffectConfirmationUi` inside
 * the step.
 *
 * A separate UI is needed because the natural language interface significantly
 * changes the permission prompt.
 *
 * TODO(b/516828269): Remove `renderSideEffectConfirmationUi` once the natural
 * language interface launches.
 */
export declare function renderPermissionPrompt(step: Step, disclaimerText: string): Lit.LitTemplate;
