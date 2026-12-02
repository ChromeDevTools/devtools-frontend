/**
 * @license
 * Copyright 2026 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Extension } from '../api/Extension.js';
import { UnsupportedOperation } from '../common/Errors.js';
/**
 * WebDriver BiDi `webExtension.install` only returns the extension ID, so
 * name and version are not available.
 *
 * @internal
 */
export class BidiExtension extends Extension {
    constructor(id, path) {
        super(id, '', '', path, true);
    }
    workers() {
        throw new UnsupportedOperation();
    }
    pages() {
        throw new UnsupportedOperation();
    }
    triggerAction(_page) {
        throw new UnsupportedOperation();
    }
}
//# sourceMappingURL=Extension.js.map