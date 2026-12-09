// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../core/common/common.js';
import * as i18n from '../../../core/i18n/i18n.js';
import type * as Trace from '../../../models/trace/trace.js';

/**
 * Takes an UTF-8, gzips then base64's it.
 */
async function toCompressedBase64(string: string): Promise<string> {
  const compAb = await Common.Gzip.compress(string);
  const strb64 = await Common.Base64.encode(compAb);
  return strb64;
}

/**
 * Opens a new tab to an external page and sends data via base64 encoded url params.
 */
async function openTabWithUrlData(data: object, urlString: string, windowName: string): Promise<void> {
  const url = new URL(urlString);
  url.hash = await toCompressedBase64(JSON.stringify(data));
  url.searchParams.set('gzip', '1');
  window.open(url.toString(), windowName);
}

/**
 * Opens a new tab to the treemap app and sends the data using URL.fragment
 */
export function openTreemap(treemapData: Trace.Extras.Treemap.TreemapData, mainDocumentUrl: string,
                            windowNameSuffix: string): void {
  const treemapOptions = {
    lhr: {
      mainDocumentUrl,
      audits: {
        'script-treemap-data': {
          details: {
            type: 'treemap-data',
            nodes: treemapData,
          },
        },
      },
      configSettings: {
        locale: i18n.DevToolsLocale.DevToolsLocale.instance().locale,
      },
    },
    initialView: 'duplicate-modules',
  };
  const url = 'https://googlechrome.github.io/lighthouse/treemap/';
  const windowName = `treemap-${windowNameSuffix}`;

  void openTabWithUrlData(treemapOptions, url, windowName);
}
