/**
 * @license
 * Copyright 2026 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Extension } from '../api/Extension.js';
import type { Page } from '../api/Page.js';
import type { WebWorker } from '../api/WebWorker.js';
/**
 * WebDriver BiDi `webExtension.install` only returns the extension ID, so
 * name and version are not available.
 *
 * @internal
 */
export declare class BidiExtension extends Extension {
    constructor(id: string, path: string);
    workers(): Promise<WebWorker[]>;
    pages(): Promise<Page[]>;
    triggerAction(_page: Page): Promise<void>;
}
//# sourceMappingURL=Extension.d.ts.map