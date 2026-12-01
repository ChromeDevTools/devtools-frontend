// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as SDK from './sdk.js';

describe('SecurityOrigin', () => {
  describe('create', () => {
    it('creates standard origin matching scheme, host, and port', () => {
      const origin1 = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com/path1');
      const origin2 = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com/path2');
      const originDifferent = SDK.SecurityOrigin.SecurityOrigin.create('https://other.com/path1');

      assert.isFalse(origin1.isOpaque());
      assert.isTrue(origin1.isSameOriginWith(origin2));
      assert.isFalse(origin1.isSameOriginWith(originDifferent));
      assert.isFalse(origin1.isSameOriginWith(null));
    });

    it('isolates file:// URLs by full path', () => {
      const file1 = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/attacker.html');
      const file1Duplicate = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/attacker.html');
      const file2 = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/victim.html');

      assert.isFalse(file1.isOpaque());
      assert.isTrue(file1.isSameOriginWith(file1Duplicate));
      assert.isFalse(file1.isSameOriginWith(file2));
    });

    it('isolates file:// URLs on different UNC hosts', () => {
      const unc1 = SDK.SecurityOrigin.SecurityOrigin.create('file://server1/share/file.html');
      const unc2 = SDK.SecurityOrigin.SecurityOrigin.create('file://server2/share/file.html');

      assert.isFalse(unc1.isOpaque());
      assert.isFalse(unc1.isSameOriginWith(unc2));
    });

    it('treats collapsed file:// and file:/// URLs without a path as unique opaque origins', () => {
      const fileEmpty1 = SDK.SecurityOrigin.SecurityOrigin.create('file://');
      const fileEmpty2 = SDK.SecurityOrigin.SecurityOrigin.create('file://');
      const fileRoot1 = SDK.SecurityOrigin.SecurityOrigin.create('file:///');
      const fileRoot2 = SDK.SecurityOrigin.SecurityOrigin.create('file:///');

      assert.isTrue(fileEmpty1.isOpaque());
      assert.isTrue(fileEmpty2.isOpaque());
      assert.isTrue(fileRoot1.isOpaque());
      assert.isTrue(fileRoot2.isOpaque());

      assert.isFalse(fileEmpty1.isSameOriginWith(fileEmpty2));
      assert.isFalse(fileRoot1.isSameOriginWith(fileRoot2));
      assert.isFalse(fileEmpty1.isSameOriginWith(fileRoot1));
    });

    it('treats opaque URLs as unique opaque origins that do not match each other', () => {
      const data1 = SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,hello');
      const data2 = SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,hello');
      const blobFile1 = SDK.SecurityOrigin.SecurityOrigin.create('blob:file:///1234-5678');
      const blobFile2 = SDK.SecurityOrigin.SecurityOrigin.create('blob:file:///1234-5678');
      const aboutBlank = SDK.SecurityOrigin.SecurityOrigin.create('about:blank');
      const nullOrigin = SDK.SecurityOrigin.SecurityOrigin.create('null');
      const rawOpaqueOrigin1 = SDK.SecurityOrigin.SecurityOrigin.create('://');
      const rawOpaqueOrigin2 = SDK.SecurityOrigin.SecurityOrigin.create('://');
      const emptyOrigin = SDK.SecurityOrigin.SecurityOrigin.create('');
      const detachedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('detached');

      assert.isTrue(data1.isOpaque());
      assert.isTrue(data2.isOpaque());
      assert.isTrue(blobFile1.isOpaque());
      assert.isTrue(blobFile2.isOpaque());
      assert.isTrue(aboutBlank.isOpaque());
      assert.isTrue(nullOrigin.isOpaque());
      assert.isTrue(rawOpaqueOrigin1.isOpaque());
      assert.isTrue(rawOpaqueOrigin2.isOpaque());
      assert.isTrue(emptyOrigin.isOpaque());
      assert.isTrue(detachedOrigin.isOpaque());

      assert.isFalse(data1.isSameOriginWith(data2));
      assert.isFalse(blobFile1.isSameOriginWith(blobFile2));
      assert.isFalse(data1.isSameOriginWith(aboutBlank));
      assert.isFalse(nullOrigin.isSameOriginWith(emptyOrigin));
      assert.isFalse(rawOpaqueOrigin1.isSameOriginWith(rawOpaqueOrigin2));
      assert.isFalse(rawOpaqueOrigin1.isSameOriginWith(nullOrigin));
      assert.isFalse(detachedOrigin.isSameOriginWith(emptyOrigin));
    });

    it('normalizes imported artifact schemes and hostnames to lowercase', () => {
      const harLower = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com');
      const harUpper = SDK.SecurityOrigin.SecurityOrigin.create('IMPORTED-HAR://EXAMPLE.COM/other');
      const lighthouseLower = SDK.SecurityOrigin.SecurityOrigin.create('imported-lighthouse://example.com');
      const lighthouseUpper = SDK.SecurityOrigin.SecurityOrigin.create('IMPORTED-LIGHTHOUSE://EXAMPLE.COM/other');
      const traceLower = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com');
      const traceUpper = SDK.SecurityOrigin.SecurityOrigin.create('IMPORTED-TRACE://EXAMPLE.COM/other');

      assert.isFalse(harUpper.isOpaque());
      assert.isTrue(harLower.isSameOriginWith(harUpper));
      assert.isTrue(harUpper.isSameOriginWith(harLower));
      assert.strictEqual(harUpper.siteId(), 'imported-har://example.com');

      assert.isFalse(lighthouseUpper.isOpaque());
      assert.isTrue(lighthouseLower.isSameOriginWith(lighthouseUpper));
      assert.isTrue(lighthouseUpper.isSameOriginWith(lighthouseLower));
      assert.strictEqual(lighthouseUpper.siteId(), 'imported-lighthouse://example.com');

      assert.isFalse(traceUpper.isOpaque());
      assert.isTrue(traceLower.isSameOriginWith(traceUpper));
      assert.isTrue(traceUpper.isSameOriginWith(traceLower));
      assert.strictEqual(traceUpper.siteId(), 'imported-trace://example.com');
    });

    it('ignores paths, query strings, and fragments for imported artifact origins', () => {
      const harBase = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com');
      const harWithPath = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com/api/data?filter=1#hash');
      const traceBase = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com');
      const traceWithPath =
          SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com/trace.json?token=123#sec');
      const traceQueryOnly = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com?token=123');
      const traceHashOnly = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com#sec');

      assert.isTrue(harBase.isSameOriginWith(harWithPath));
      assert.strictEqual(harWithPath.siteId(), 'imported-har://example.com');

      assert.isTrue(traceBase.isSameOriginWith(traceWithPath));
      assert.isTrue(traceBase.isSameOriginWith(traceQueryOnly));
      assert.isTrue(traceBase.isSameOriginWith(traceHashOnly));
      assert.strictEqual(traceWithPath.siteId(), 'imported-trace://example.com');
      assert.strictEqual(traceQueryOnly.siteId(), 'imported-trace://example.com');
      assert.strictEqual(traceHashOnly.siteId(), 'imported-trace://example.com');
    });

    it('isolates imported artifact schemes from live web origins and other artifact schemes', () => {
      const har = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com/api/data');
      const harOtherDomain = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://other.com/api/data');
      const lighthouse = SDK.SecurityOrigin.SecurityOrigin.create('imported-lighthouse://example.com/report.json');
      const lighthouseOtherDomain = SDK.SecurityOrigin.SecurityOrigin.create('imported-lighthouse://other.com');
      const trace = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com/trace.json');
      const traceOtherDomain = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://other.com');
      const livePage = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com/api/data');

      // Live page isolation
      assert.isFalse(har.isSameOriginWith(livePage));
      assert.isFalse(livePage.isSameOriginWith(har));
      assert.isFalse(lighthouse.isSameOriginWith(livePage));
      assert.isFalse(livePage.isSameOriginWith(lighthouse));
      assert.isFalse(trace.isSameOriginWith(livePage));
      assert.isFalse(livePage.isSameOriginWith(trace));

      // Cross-artifact scheme isolation
      assert.isFalse(trace.isSameOriginWith(har));
      assert.isFalse(har.isSameOriginWith(trace));
      assert.isFalse(lighthouse.isSameOriginWith(har));
      assert.isFalse(har.isSameOriginWith(lighthouse));
      assert.isFalse(lighthouse.isSameOriginWith(trace));
      assert.isFalse(trace.isSameOriginWith(lighthouse));

      // Different domain isolation
      assert.isFalse(har.isSameOriginWith(harOtherDomain));
      assert.isFalse(lighthouse.isSameOriginWith(lighthouseOtherDomain));
      assert.isFalse(trace.isSameOriginWith(traceOtherDomain));
    });

    it('treats imported artifact schemes with empty host or missing authority as opaque', () => {
      const emptyHar1 = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://');
      const emptyHar2 = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://');
      const emptyTrace1 = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://');
      const emptyTrace2 = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://');
      const pathOnlyHar = SDK.SecurityOrigin.SecurityOrigin.create('imported-har:///path/to/data.har');
      const pathOnlyTrace = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace:///path/to/trace.json');
      const noAuthorityHar = SDK.SecurityOrigin.SecurityOrigin.create('imported-har:example.com');
      const noAuthorityTrace = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace:example.com');

      assert.isTrue(emptyHar1.isOpaque());
      assert.isTrue(emptyHar2.isOpaque());
      assert.isFalse(emptyHar1.isSameOriginWith(emptyHar2));

      assert.isTrue(emptyTrace1.isOpaque());
      assert.isTrue(emptyTrace2.isOpaque());
      assert.isFalse(emptyTrace1.isSameOriginWith(emptyTrace2));

      assert.isTrue(pathOnlyHar.isOpaque());
      assert.isTrue(pathOnlyTrace.isOpaque());
      assert.isTrue(noAuthorityHar.isOpaque());
      assert.isTrue(noAuthorityTrace.isOpaque());
    });

    it('does not treat URLs with hostnames containing detached as opaque', () => {
      const origin1 = SDK.SecurityOrigin.SecurityOrigin.create('https://detached.example.com/page.html');
      const origin2 = SDK.SecurityOrigin.SecurityOrigin.create('https://detached.example.com/other.html');

      assert.isFalse(origin1.isOpaque());
      assert.isTrue(origin1.isSameOriginWith(origin2));
    });
  });

  describe('createUniqueOpaque', () => {
    it('creates unique instances that only match themselves', () => {
      const opaque1 = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      const opaque2 = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();

      assert.isTrue(opaque1.isOpaque());
      assert.isTrue(opaque2.isOpaque());
      assert.isTrue(opaque1.isSameOriginWith(opaque1));
      assert.isFalse(opaque1.isSameOriginWith(opaque2));
    });
  });

  describe('siteId', () => {
    it('returns the URL origin string for standard origins', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com:8080/path');
      assert.strictEqual(origin.siteId(), 'https://example.com:8080');
    });

    it('returns the full file URL for file origins', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/index.html');
      assert.strictEqual(origin.siteId(), 'file:///tmp/index.html');
    });

    it('returns the UUID for opaque origins', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,test');
      assert.isNotEmpty(origin.siteId());
      assert.isFalse(origin.siteId().startsWith('data:'));
    });
  });

  describe('isFile', () => {
    it('returns true for file URLs and false for other origins', () => {
      const fileOrigin = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/index.html');
      const webOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const opaqueOrigin = SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,test');

      assert.isTrue(fileOrigin.isFile());
      assert.isFalse(webOrigin.isFile());
      assert.isFalse(opaqueOrigin.isFile());
    });
  });

  describe('createForImportedTrace', () => {
    it('creates an imported-trace origin for a standard web URL', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('https://example.com/trace/path');
      const expectedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://example.com');
      assert.isTrue(origin.isSameOriginWith(expectedOrigin));
      assert.isFalse(origin.isOpaque());
    });

    it('creates an imported-trace origin preserving port for URLs with port', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('http://localhost:8080/app');
      const expectedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-trace://localhost:8080');
      assert.isTrue(origin.isSameOriginWith(expectedOrigin));
      assert.isFalse(origin.isOpaque());
    });

    it('isolates imported trace origin from live web origins', () => {
      const traceOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('https://example.com');
      const webOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isFalse(traceOrigin.isSameOriginWith(webOrigin));
    });

    it('returns an opaque origin when URL is null or undefined', () => {
      const nullOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace(null);
      const undefinedOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace(undefined);
      assert.isTrue(nullOrigin.isOpaque());
      assert.isTrue(undefinedOrigin.isOpaque());
      assert.isFalse(nullOrigin.isSameOriginWith(undefinedOrigin));
    });

    it('returns an opaque origin when URL is empty or invalid', () => {
      const emptyOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('');
      const invalidOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('invalid:url');
      assert.isTrue(emptyOrigin.isOpaque());
      assert.isTrue(invalidOrigin.isOpaque());
      assert.isFalse(emptyOrigin.isSameOriginWith(invalidOrigin));
    });

    it('returns an opaque origin when URL is not a string at runtime', () => {
      const objectOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace({} as unknown as string);
      assert.isTrue(objectOrigin.isOpaque());
    });

    it('returns an opaque origin for local files without host', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('file:///tmp/trace.json');
      assert.isTrue(origin.isOpaque());
    });

    it('returns an opaque origin for data or about URLs', () => {
      const dataOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('data:text/html,<html></html>');
      const aboutOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('about:blank');
      assert.isTrue(dataOrigin.isOpaque());
      assert.isTrue(aboutOrigin.isOpaque());
      assert.isFalse(dataOrigin.isSameOriginWith(aboutOrigin));
    });
  });

  describe('createForImportedLighthouse', () => {
    it('creates an imported-lighthouse origin for a standard web URL', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('https://example.com/report/path');
      const expectedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-lighthouse://example.com');
      assert.isTrue(origin.isSameOriginWith(expectedOrigin));
      assert.isFalse(origin.isOpaque());
    });

    it('creates an imported-lighthouse origin preserving port for URLs with port', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('http://localhost:8080/app');
      const expectedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-lighthouse://localhost:8080');
      assert.isTrue(origin.isSameOriginWith(expectedOrigin));
      assert.isFalse(origin.isOpaque());
    });

    it('isolates imported lighthouse origin from live web origins and other imported schemes', () => {
      const lighthouseOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('https://example.com');
      const webOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const traceOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('https://example.com');
      const harOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com');

      assert.isFalse(lighthouseOrigin.isSameOriginWith(webOrigin));
      assert.isFalse(lighthouseOrigin.isSameOriginWith(traceOrigin));
      assert.isFalse(lighthouseOrigin.isSameOriginWith(harOrigin));
    });

    it('returns an opaque origin when URL is null or undefined', () => {
      const nullOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse(null);
      const undefinedOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse(undefined);
      assert.isTrue(nullOrigin.isOpaque());
      assert.isTrue(undefinedOrigin.isOpaque());
      assert.isFalse(nullOrigin.isSameOriginWith(undefinedOrigin));
    });

    it('returns an opaque origin when URL is empty, invalid, or not a string at runtime', () => {
      const emptyOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('');
      const invalidOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('invalid:url');
      const numericOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse(123 as unknown as string);
      const objectOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse({} as unknown as string);
      assert.isTrue(emptyOrigin.isOpaque());
      assert.isTrue(invalidOrigin.isOpaque());
      assert.isTrue(numericOrigin.isOpaque());
      assert.isTrue(objectOrigin.isOpaque());
      assert.isFalse(emptyOrigin.isSameOriginWith(invalidOrigin));
      assert.isFalse(numericOrigin.isSameOriginWith(objectOrigin));
    });

    it('returns an opaque origin for local files without host', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('file:///tmp/report.json');
      assert.isTrue(origin.isOpaque());
    });

    it('returns an opaque origin for data or about URLs', () => {
      const dataOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('data:text/html,<html></html>');
      const aboutOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('about:blank');
      assert.isTrue(dataOrigin.isOpaque());
      assert.isTrue(aboutOrigin.isOpaque());
      assert.isFalse(dataOrigin.isSameOriginWith(aboutOrigin));
    });
  });

  describe('isImported', () => {
    it('returns true for imported artifact origins and false for live, file, and opaque origins', () => {
      const harOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com');
      const traceOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('https://example.com');
      const lighthouseOrigin = SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('https://example.com');
      const webOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const fileOrigin = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/index.html');
      const opaqueOrigin = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      const emptyImportedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('imported-lighthouse://');

      assert.isTrue(harOrigin.isImported());
      assert.isTrue(traceOrigin.isImported());
      assert.isTrue(lighthouseOrigin.isImported());
      assert.isFalse(webOrigin.isImported());
      assert.isFalse(fileOrigin.isImported());
      assert.isFalse(opaqueOrigin.isImported());
      assert.isFalse(emptyImportedOrigin.isImported());
    });
  });
});
