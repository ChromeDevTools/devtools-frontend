// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../platform/platform.js';

import type {SecurityOrigin} from './SecurityOrigin.js';
import type {DebugId, SourceMapV3} from './SourceMap.js';

/** A thin wrapper around the Cache API to store source map JSONs keyed on Debug IDs */
export class SourceMapCache {
  static create(): SourceMapCache {
    if (!Platform.HostRuntime.HOST_RUNTIME.getCacheStorage()) {
      return IN_MEMORY_INSTANCE as unknown as
          SourceMapCache;  // TS doesn't like that our in-memory class doesn't have the same private fields.
    }
    return new SourceMapCache('devtools-source-map-cache');
  }

  static createForTest(name: string): SourceMapCache {
    return new SourceMapCache(name);
  }

  readonly #name: string;
  #cachePromise?: Promise<Platform.HostRuntime.CacheEntry>;

  private constructor(name: string) {
    this.#name = name;
  }

  async set(debugId: DebugId, scriptOrigin: SecurityOrigin, loaderOrigin: SecurityOrigin,
            sourceMap: SourceMapV3): Promise<void> {
    if (scriptOrigin.isOpaque() || loaderOrigin.isOpaque()) {
      return;
    }
    const cache = await this.#cache();
    await cache?.put(urlForDebugId(debugId, scriptOrigin, loaderOrigin), new Response(JSON.stringify(sourceMap)));
  }

  async get(debugId: DebugId, scriptOrigin: SecurityOrigin, loaderOrigin: SecurityOrigin): Promise<SourceMapV3|null> {
    if (scriptOrigin.isOpaque() || loaderOrigin.isOpaque()) {
      return null;
    }
    const cache = await this.#cache();
    const response = await cache?.match(urlForDebugId(debugId, scriptOrigin, loaderOrigin));
    return (await response?.json() as SourceMapV3 | undefined) ?? null;
  }

  async #cache(): Promise<Platform.HostRuntime.CacheEntry|undefined> {
    if (this.#cachePromise) {
      return await this.#cachePromise;
    }

    const cacheStorage = Platform.HostRuntime.HOST_RUNTIME.getCacheStorage();
    if (!cacheStorage) {
      return undefined;
    }
    this.#cachePromise = cacheStorage.open(this.#name);
    return await this.#cachePromise;
  }

  async disposeForTest(): Promise<void> {
    await Platform.HostRuntime.HOST_RUNTIME.getCacheStorage()?.delete(this.#name);
  }
}

/**
 * The Cache API only allows URLs as keys, so we construct a simple one. Given
 * that we have our own cache, we have no risk of conflicting URLs.
 */
function urlForDebugId(debugId: DebugId, scriptOrigin: SecurityOrigin, loaderOrigin: SecurityOrigin): string {
  return `http://debug.id/${encodeURIComponent(debugId)}?origin=${encodeURIComponent(scriptOrigin.siteId())}&loader=${
      encodeURIComponent(loaderOrigin.siteId())}`;
}

const IN_MEMORY_INSTANCE = new (class implements Pick<SourceMapCache, 'get'|'set'|'disposeForTest'> {
  readonly #cache = new Map<string, SourceMapV3>();

  async set(debugId: DebugId, scriptOrigin: SecurityOrigin, loaderOrigin: SecurityOrigin,
            sourceMap: SourceMapV3): Promise<void> {
    if (scriptOrigin.isOpaque() || loaderOrigin.isOpaque()) {
      return;
    }
    this.#cache.set(urlForDebugId(debugId, scriptOrigin, loaderOrigin), sourceMap);
  }

  async get(debugId: DebugId, scriptOrigin: SecurityOrigin, loaderOrigin: SecurityOrigin): Promise<SourceMapV3|null> {
    if (scriptOrigin.isOpaque() || loaderOrigin.isOpaque()) {
      return null;
    }
    return this.#cache.get(urlForDebugId(debugId, scriptOrigin, loaderOrigin)) ?? null;
  }

  async disposeForTest(): Promise<void> {
    this.#cache.clear();
  }
})();
