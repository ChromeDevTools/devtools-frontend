// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
var _a, _b;
// See http://www.softwareishard.com/blog/har-12-spec/
// for HAR specification.
// FIXME: Some fields are not yet supported due to back-end limitations.
// See https://bugs.webkit.org/show_bug.cgi?id=58127 for details.
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
export class Log {
    static pseudoWallTime(request, monotonicTime) {
        return new Date(request.pseudoWallTime(monotonicTime) * 1000);
    }
    static async build(requests, options) {
        const log = new _a();
        const entryPromises = [];
        for (const request of requests) {
            entryPromises.push(Entry.build(request, options));
        }
        const entries = await Promise.all(entryPromises);
        return { version: '1.2', creator: log.#creator(), pages: log.#buildPages(requests), entries };
    }
    #creator() {
        const userAgent = Platform.HostRuntime.HOST_RUNTIME.getUserAgent();
        const webKitVersion = /AppleWebKit\/([^ ]+)/.exec(userAgent);
        return { name: 'WebInspector', version: webKitVersion ? webKitVersion[1] : 'n/a' };
    }
    #buildPages(requests) {
        const seenIdentifiers = new Set();
        const pages = [];
        for (let i = 0; i < requests.length; ++i) {
            const request = requests[i];
            const page = SDK.PageLoad.PageLoad.forRequest(request);
            if (!page || seenIdentifiers.has(page.id)) {
                continue;
            }
            seenIdentifiers.add(page.id);
            pages.push(this.#convertPage(page, request));
        }
        return pages;
    }
    #convertPage(page, request) {
        return {
            startedDateTime: _a.pseudoWallTime(request, page.startTime).toJSON(),
            id: 'page_' + page.id,
            title: page.url,
            pageTimings: {
                onContentLoad: this.#pageEventTime(page, page.contentLoadTime),
                onLoad: this.#pageEventTime(page, page.loadTime),
            },
        };
    }
    #pageEventTime(page, time) {
        const startTime = page.startTime;
        if (time === -1 || startTime === -1) {
            return -1;
        }
        return Entry.toMilliseconds(time - startTime);
    }
}
_a = Log;
export class Entry {
    #request;
    constructor(request) {
        this.#request = request;
    }
    static toMilliseconds(time) {
        return time === -1 ? -1 : time * 1000;
    }
    static async build(request, options) {
        const harEntry = new _b(request);
        let ipAddress = harEntry.#request.remoteAddress();
        const portPositionInString = ipAddress.lastIndexOf(':');
        const connection = portPositionInString !== -1 ? ipAddress.substring(portPositionInString + 1) : undefined;
        if (portPositionInString !== -1) {
            ipAddress = ipAddress.substr(0, portPositionInString);
        }
        const timings = harEntry.#buildTimings();
        let time = 0;
        // "ssl" is included in the connect field, so do not double count it.
        for (const t of [timings.blocked, timings.dns, timings.connect, timings.send, timings.wait, timings.receive]) {
            time += Math.max(t, 0);
        }
        const initiator = harEntry.#request.initiator();
        let exportedInitiator = null;
        if (initiator) {
            exportedInitiator = {
                type: initiator.type,
            };
            if (initiator.url !== undefined) {
                exportedInitiator.url = initiator.url;
            }
            if (initiator.requestId !== undefined) {
                exportedInitiator.requestId = initiator.requestId;
            }
            if (initiator.lineNumber !== undefined) {
                exportedInitiator.lineNumber = initiator.lineNumber;
            }
            if (initiator.stack) {
                exportedInitiator.stack = initiator.stack;
            }
        }
        const entry = {
            _initialPriority: harEntry.#request.initialPriority(),
            _initiator: exportedInitiator,
            _priority: harEntry.#request.priority(),
            _resourceType: harEntry.#request.resourceType().name(),
            cache: {},
            connection,
            request: await harEntry.#buildRequest(),
            response: harEntry.#buildResponse(),
            // IPv6 address should not have square brackets per (https://tools.ietf.org/html/rfc2373#section-2.2).
            serverIPAddress: ipAddress.replace(/\[\]/g, ''),
            startedDateTime: Log.pseudoWallTime(harEntry.#request, harEntry.#request.issueTime()).toJSON(),
            time,
            timings,
        };
        // Sanitize HAR to remove sensitive data.
        if (options.sanitize) {
            entry.response.cookies = [];
            entry.response.headers =
                entry.response.headers.filter(({ name }) => !['set-cookie'].includes(name.toLocaleLowerCase()));
            entry.request.cookies = [];
            entry.request.headers =
                entry.request.headers.filter(({ name }) => !['authorization', 'cookie'].includes(name.toLocaleLowerCase()));
        }
        // Chrome specific.
        if (harEntry.#request.cached()) {
            entry._fromCache = harEntry.#request.cachedInMemory() ? 'memory' : 'disk';
        }
        else {
            delete entry._fromCache;
        }
        if (harEntry.#request.connectionId !== '0') {
            entry._connectionId = harEntry.#request.connectionId;
        }
        else {
            delete entry._connectionId;
        }
        const page = SDK.PageLoad.PageLoad.forRequest(harEntry.#request);
        if (page) {
            entry.pageref = 'page_' + page.id;
        }
        else {
            delete entry.pageref;
        }
        if (harEntry.#request.resourceType() === Common.ResourceType.resourceTypes.WebSocket) {
            const messages = [];
            for (const message of harEntry.#request.frames()) {
                messages.push({ type: message.type, time: message.time, opcode: message.opCode, data: message.text });
            }
            entry._webSocketMessages = messages;
        }
        else {
            delete entry._webSocketMessages;
        }
        const eventSourceMessages = harEntry.#request.eventSourceMessages();
        if (eventSourceMessages?.length) {
            const messages = [];
            for (const message of eventSourceMessages) {
                const messageDTO = {
                    time: message.time,
                    eventName: message.eventName,
                    eventId: message.eventId,
                };
                if (!options.sanitize) {
                    // Omit the data when sanitizing, as it could contain sensitive information.
                    messageDTO.data = message.data;
                }
                messages.push(messageDTO);
            }
            entry._eventSourceMessages = messages;
        }
        else {
            delete entry._eventSourceMessages;
        }
        return entry;
    }
    async #buildRequest() {
        const headersText = this.#request.requestHeadersText();
        const res = {
            method: this.#request.requestMethod,
            url: this.#buildRequestURL(this.#request.url()),
            httpVersion: this.#request.requestHttpVersion(),
            headers: this.#request.requestHeaders(),
            queryString: this.#buildParameters(this.#request.queryParameters || []),
            cookies: this.#buildCookies(this.#request.includedRequestCookies().map(includedRequestCookie => includedRequestCookie.cookie)),
            headersSize: headersText ? headersText.length : -1,
            bodySize: await this.#requestBodySize(),
        };
        const postData = await this.#buildPostData();
        if (postData) {
            res.postData = postData;
        }
        else {
            delete res.postData;
        }
        return res;
    }
    #buildResponse() {
        const headersText = this.#request.responseHeadersText;
        return {
            status: this.#request.statusCode,
            statusText: this.#request.statusText,
            httpVersion: this.#request.responseHttpVersion(),
            headers: this.#request.responseHeaders,
            cookies: this.#buildCookies(this.#request.responseCookies),
            content: this.#buildContent(),
            redirectURL: this.#request.responseHeaderValue('Location') || '',
            headersSize: headersText ? headersText.length : -1,
            bodySize: this.responseBodySize,
            _transferSize: this.#request.transferSize,
            _error: this.#request.localizedFailDescription,
            _fetchedViaServiceWorker: this.#request.fetchedViaServiceWorker,
            _responseCacheStorageCacheName: this.#request.getResponseCacheStorageCacheName(),
            _serviceWorkerResponseSource: this.#request.serviceWorkerResponseSource(),
            _serviceWorkerRouterRuleIdMatched: this.#request.serviceWorkerRouterInfo?.ruleIdMatched ?? undefined,
            _serviceWorkerRouterMatchedSourceType: this.#request.serviceWorkerRouterInfo?.matchedSourceType ?? undefined,
            _serviceWorkerRouterActualSourceType: this.#request.serviceWorkerRouterInfo?.actualSourceType ?? undefined,
        };
    }
    #buildContent() {
        const content = {
            size: this.#request.resourceSize,
            mimeType: this.#request.mimeType || 'x-unknown',
        };
        const compression = this.responseCompression;
        if (typeof compression === 'number') {
            content.compression = compression;
        }
        else {
            delete content.compression;
        }
        return content;
    }
    #buildTimings() {
        // Order of events: request_start = 0, [proxy], [dns], [connect [ssl]], [send], duration
        const timing = this.#request.timing;
        const issueTime = this.#request.issueTime();
        const startTime = this.#request.startTime;
        const result = {
            blocked: -1,
            dns: -1,
            ssl: -1,
            connect: -1,
            send: 0,
            wait: 0,
            receive: 0,
            _blocked_queueing: -1,
        };
        const queuedTime = (issueTime < startTime) ? startTime - issueTime : -1;
        result.blocked = _b.toMilliseconds(queuedTime);
        result._blocked_queueing = _b.toMilliseconds(queuedTime);
        let highestTime = 0;
        if (timing) {
            // "blocked" here represents both queued + blocked/stalled + proxy (ie: anything before request was started).
            // We pick the better of when the network request start was reported and pref timing.
            const blockedStart = leastNonNegative([timing.dnsStart, timing.connectStart, timing.sendStart]);
            if (blockedStart !== Infinity) {
                result.blocked += blockedStart;
            }
            // Proxy is part of blocked but sometimes (like quic) blocked is -1 but has proxy timings.
            if (timing.proxyEnd !== -1) {
                result._blocked_proxy = timing.proxyEnd - timing.proxyStart;
            }
            if (result._blocked_proxy && result._blocked_proxy > result.blocked) {
                result.blocked = result._blocked_proxy;
            }
            const dnsStart = timing.dnsEnd >= 0 ? blockedStart : 0;
            const dnsEnd = timing.dnsEnd >= 0 ? timing.dnsEnd : -1;
            result.dns = dnsEnd - dnsStart;
            // SSL timing is included in connection timing.
            const sslStart = timing.sslEnd > 0 ? timing.sslStart : 0;
            const sslEnd = timing.sslEnd > 0 ? timing.sslEnd : -1;
            result.ssl = sslEnd - sslStart;
            const connectStart = timing.connectEnd >= 0 ? leastNonNegative([dnsEnd, blockedStart]) : 0;
            const connectEnd = timing.connectEnd >= 0 ? timing.connectEnd : -1;
            result.connect = connectEnd - connectStart;
            // Send should not be -1 for legacy reasons even if it is served from cache.
            const sendStart = timing.sendEnd >= 0 ? Math.max(connectEnd, dnsEnd, blockedStart) : 0;
            const sendEnd = timing.sendEnd >= 0 ? timing.sendEnd : 0;
            result.send = sendEnd - sendStart;
            // Quic sometimes says that sendStart is before connectionEnd (see: crbug.com/740792)
            if (result.send < 0) {
                result.send = 0;
            }
            highestTime = Math.max(sendEnd, connectEnd, sslEnd, dnsEnd, blockedStart, 0);
            // Custom fields for service worker timings.
            result._workerStart = timing.workerStart;
            result._workerReady = timing.workerReady;
            result._workerFetchStart = timing.workerFetchStart;
            result._workerRespondWithSettled = timing.workerRespondWithSettled;
            result._workerRouterEvaluationStart = timing.workerRouterEvaluationStart;
            result._workerCacheLookupStart = timing.workerCacheLookupStart;
        }
        else if (this.#request.responseReceivedTime === -1) {
            // Means that we don't have any more details after blocked, so attribute all to blocked.
            result.blocked = _b.toMilliseconds(this.#request.endTime - issueTime);
            return result;
        }
        const requestTime = timing ? timing.requestTime : startTime;
        const waitStart = highestTime;
        const waitEnd = _b.toMilliseconds(this.#request.responseReceivedTime - requestTime);
        result.wait = waitEnd - waitStart;
        const receiveStart = waitEnd;
        const receiveEnd = _b.toMilliseconds(this.#request.endTime - requestTime);
        result.receive = Math.max(receiveEnd - receiveStart, 0);
        return result;
        function leastNonNegative(values) {
            return values.reduce((best, value) => (value >= 0 && value < best) ? value : best, Infinity);
        }
    }
    async #buildPostData() {
        const postData = await this.#request.requestFormData();
        if (!postData) {
            return null;
        }
        const res = { mimeType: this.#request.requestContentType() || '', text: postData, params: undefined };
        const formParameters = await this.#request.formParameters();
        if (formParameters) {
            res.params = this.#buildParameters(formParameters);
        }
        else {
            delete res.params;
        }
        return res;
    }
    #buildParameters(parameters) {
        return parameters.slice();
    }
    #buildRequestURL(url) {
        return Common.ParsedURL.ParsedURL.split(url, '#', 2)[0];
    }
    #buildCookies(cookies) {
        return cookies.map(this.#buildCookie.bind(this));
    }
    #buildCookie(cookie) {
        const c = {
            name: cookie.name(),
            value: cookie.value(),
            path: cookie.path(),
            domain: cookie.domain(),
            expires: cookie.expiresDate(Log.pseudoWallTime(this.#request, this.#request.startTime)),
            httpOnly: cookie.httpOnly(),
            secure: cookie.secure(),
        };
        if (cookie.sameSite()) {
            c.sameSite = cookie.sameSite();
        }
        else {
            delete c.sameSite;
        }
        if (cookie.partitionKey()) {
            c.partitionKey = cookie.partitionKey();
        }
        else {
            delete c.partitionKey;
        }
        return c;
    }
    async #requestBodySize() {
        const postData = await this.#request.requestFormData();
        if (!postData) {
            return 0;
        }
        // As per the har spec, returns the length in bytes of the posted data.
        // TODO(jarhar): This will be wrong if the underlying encoding is not UTF-8. SDK.NetworkRequest.NetworkRequest.requestFormData is
        //   assumed to be UTF-8 because the backend decodes post data to a UTF-8 string regardless of the provided
        //   content-type/charset in InspectorNetworkAgent::FormDataToString
        return new TextEncoder().encode(postData).length;
    }
    get responseBodySize() {
        if (this.#request.cached() || this.#request.statusCode === 304) {
            return 0;
        }
        if (!this.#request.responseHeadersText) {
            return -1;
        }
        return this.#request.transferSize - this.#request.responseHeadersText.length;
    }
    get responseCompression() {
        if (this.#request.cached() || this.#request.statusCode === 304 || this.#request.statusCode === 206) {
            return;
        }
        if (!this.#request.responseHeadersText) {
            return;
        }
        return this.#request.resourceSize - this.responseBodySize;
    }
}
_b = Entry;
//# sourceMappingURL=Log.js.map