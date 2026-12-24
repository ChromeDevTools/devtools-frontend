// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Formatter from '../../models/formatter/formatter.js';
import * as TextUtils from '../text_utils/text_utils.js';
/** If a script failed to parse, we stash null in order to prevent unnecessary re-parsing */
const moduleScopeTrees = new WeakMap();
const scriptScopeTrees = new WeakMap();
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
export function scopeTreeForScript(script) {
    if (script.isWasm()) {
        return Promise.resolve(null);
    }
    const contentPromise = script.requestContentData();
    const cache = script.isModule ? moduleScopeTrees : scriptScopeTrees;
    let promise = cache.get(contentPromise);
    if (promise === undefined) {
        const sourceType = script.isModule ? 'module' : 'script';
        promise = contentPromise.then(content => {
            if (TextUtils.ContentData.ContentData.isError(content)) {
                return null;
            }
            return Formatter.FormatterWorkerPool.formatterWorkerPool()
                .javaScriptScopeTree(content.text, sourceType)
                .then(scopeTree => scopeTree ? ({ scopeTree, text: content.textObj }) : null)
                .catch(() => null);
        });
        cache.set(contentPromise, promise);
    }
    // We intentionally return `null` here if the script already failed to parse once.
    return promise;
}
//# sourceMappingURL=ScopeTreeCache.js.map