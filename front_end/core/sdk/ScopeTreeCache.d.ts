import * as Formatter from '../../models/formatter/formatter.js';
import * as TextUtils from '../text_utils/text_utils.js';
import type { Script } from './Script.js';
type ScopeTreeNode = Formatter.FormatterWorkerPool.ScopeTreeNode;
type Text = TextUtils.Text.Text;
type ScopeTreePromise = Promise<{
    readonly scopeTree: ScopeTreeNode;
    readonly text: Text;
} | null>;
/**
 * Computes and caches the scope tree for `script`.
 *
 * We key weakly on the content promise returned by {@link Script.requestContentData}
 * (separated by module vs. classic script parsing), so identical scripts running across
 * multiple targets (e.g. workers) share a single parsed scope tree while preserving
 * weak ownership. Callers must treat the returned tree as immutable.
 *
 * We also return a {@link TextUtils.Text.Text} instance. The scope tree uses offsets
 * and the text allows conversion from/to line/column numbers.
 */
export declare function scopeTreeForScript(script: Script): ScopeTreePromise;
export {};
