import { Extension } from '../api/api.js';
import { DEBUG_PREFIXES } from '../common/Debug.js';
import { isErrorLike } from '../util/ErrorLike.js';
import { isTargetClosedError } from './Connection.js';
export class CdpExtension extends Extension {
    // needed to access the CDPSession to trigger an extension action.
    #browser;
    #logger;
    /*
     * @internal
     */
    constructor(id, version, name, path, enabled, browser, logger) {
        super(id, version, name, path, enabled);
        this.#browser = browser;
        this.#logger = logger;
    }
    async workers() {
        const targets = this.#browser.targets();
        const extensionWorkers = targets.filter((target) => {
            const targetUrl = target.url();
            return (target.type() === 'service_worker' &&
                targetUrl.startsWith('chrome-extension://' + this.id));
        });
        const workers = await Promise.all(extensionWorkers.map(async (target) => {
            try {
                return await target.worker();
            }
            catch (err) {
                if (this.#canIgnoreError(err)) {
                    this.#logger?.(DEBUG_PREFIXES.error)?.(err);
                    return null;
                }
                throw err;
            }
        }));
        return workers.filter((worker) => {
            return worker !== null;
        });
    }
    async pages() {
        const targets = this.#browser.targets();
        const extensionPages = targets.filter((target) => {
            const targetUrl = target.url();
            return ((target.type() === 'page' || target.type() === 'background_page') &&
                // Prerendered pages are not visible and have no page.
                !target.subtype() &&
                targetUrl.startsWith('chrome-extension://' + this.id));
        });
        const pages = await Promise.all(extensionPages.map(async (target) => {
            try {
                return await target.asPage();
            }
            catch (err) {
                if (this.#canIgnoreError(err)) {
                    this.#logger?.(DEBUG_PREFIXES.error)?.(err);
                    return null;
                }
                throw err;
            }
        }));
        return pages.filter((page) => {
            return page !== null;
        });
    }
    async triggerAction(page) {
        await this.#browser._connection.send('Extensions.triggerAction', {
            id: this.id,
            targetId: page._tabId,
        });
    }
    #canIgnoreError(error) {
        return (isErrorLike(error) &&
            (isTargetClosedError(error) ||
                error.message.includes('No target with given id found')));
    }
}
//# sourceMappingURL=Extension.js.map