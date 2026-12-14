// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as ScopesCodec from '../../third_party/source-map-scopes-codec/source-map-scopes-codec.js';
import * as Common from '../common/common.js';
import * as Platform from '../platform/platform.js';
import * as TextUtils from '../text_utils/text_utils.js';

import type {CallFrame, Location, Scope, ScopeChainEntry} from './DebuggerModel.js';
import {scopeTreeForScript} from './ScopeTreeCache.js';
import type {Script} from './Script.js';
import {buildOriginalScopes, decodePastaRanges, type NamedFunctionRange} from './SourceMapFunctionRanges.js';
import {
  decodeRangeMappings,
  interpolateGeneratedPosition,
  interpolateOriginalPosition,
} from './SourceMapRangeMappings.js';
import {
  type PositionRange,
  type RawFrameTranslation,
  scriptRelativePosition,
  SourceMapScopesInfo,
} from './SourceMapScopesInfo.js';

/**
 * Type of the base source map JSON object, which contains the sources and the mappings at the very least, plus
 * some additional fields.
 *
 * @see {@link SourceMapV3}
 * @see {@link https://docs.google.com/document/d/1U1RGAehQwRypUTovF1KRlpiOFze0b-_2gc6fAH0KY0k Source Map Revision 3 Proposal}
 */
export interface SourceMapV3Object {
  /* eslint-disable @typescript-eslint/naming-convention */
  version: number;
  sources: string[];
  mappings: string;

  file?: string;
  sourceRoot?: string;
  sourcesContent?: Array<string|null>;

  names?: string[];
  ignoreList?: number[];
  scopes?: Array<string|null>;
  ranges?: string[];
  rangeMappings?: string;
  debugId?: string;
  x_google_linecount?: number;
  x_google_ignoreList?: number[];
  x_com_bloomberg_sourcesFunctionMappings?: string[];
  /* eslint-enable @typescript-eslint/naming-convention */
}

/**
 * Type of JSON objects that classify as valid sourcemaps per version 3 of the specification.
 *
 * We support both possible formats, the traditional source map object (represented by the {@link SourceMapV3Object} type),
 * as well as the index map format, which consists of a sequence of sections that each hold source maps objects themselves
 * or URLs to external source map files.
 *
 * @see {@link SourceMapV3Object}
 * @see {@link https://docs.google.com/document/d/1U1RGAehQwRypUTovF1KRlpiOFze0b-_2gc6fAH0KY0k Source Map Revision 3 Proposal}
 */
export type SourceMapV3 = SourceMapV3Object|{
  // clang-format off
  version: number,
  sections: Array<{
    offset: {line: number, column: number},
    map: SourceMapV3Object,
  } | {
    offset: {line: number, column: number},
    url: string,
  }>,
  file?: string,
  // clang-format on
};

/**
 * Parses the {@link content} as JSON, ignoring BOM markers in the beginning, and
 * also handling the CORB bypass prefix correctly.
 *
 * @param content the string representation of a sourcemap.
 * @returns the {@link SourceMapV3} representation of the {@link content}.
 */
export function parseSourceMap(content: string): SourceMapV3 {
  if (content.startsWith(')]}')) {
    content = content.substring(content.indexOf('\n'));
  }
  if (content.charCodeAt(0) === 0xFEFF) {
    // Strip BOM at the beginning before parsing the JSON.
    content = content.slice(1);
  }
  return JSON.parse(content) as SourceMapV3;
}

export type DebugId = Platform.Brand.Brand<string, 'DebugId'>;

export class SourceMapEntry {
  readonly lineNumber: number;
  readonly columnNumber: number;
  readonly sourceIndex?: number;
  readonly sourceURL?: Platform.DevToolsPath.UrlString;
  readonly sourceLineNumber: number;
  readonly sourceColumnNumber: number;
  readonly name?: string;
  /**
   * Whether this entry covers everything up to the following entry, mapping the generated
   * code character by character (including newlines) onto the original code.
   *
   * @see https://github.com/tc39/source-map/blob/main/proposals/range-mappings.md
   */
  readonly isRangeMapping: boolean;

  constructor(lineNumber: number, columnNumber: number, sourceIndex?: number,
              sourceURL?: Platform.DevToolsPath.UrlString, sourceLineNumber?: number, sourceColumnNumber?: number,
              name?: string, isRangeMapping = false) {
    this.lineNumber = lineNumber;
    this.columnNumber = columnNumber;
    this.sourceIndex = sourceIndex;
    this.sourceURL = sourceURL;
    this.sourceLineNumber = (sourceLineNumber as number);
    this.sourceColumnNumber = (sourceColumnNumber as number);
    this.name = name;
    this.isRangeMapping = isRangeMapping;
  }

  static compare(entry1: SourceMapEntry, entry2: SourceMapEntry): number {
    if (entry1.lineNumber !== entry2.lineNumber) {
      return entry1.lineNumber - entry2.lineNumber;
    }
    return entry1.columnNumber - entry2.columnNumber;
  }
}

export const UNBOUNDED: number = 2 ** 31 - 1;

/**
 * The original text covered by a single range mapping, used by the reverse (original to
 * generated) lookups.
 *
 * A range mapping maps every position from its entry up to the next generated entry, but the
 * source map only stores where it starts. Its end in the original source is never written
 * down and has to be interpolated from the next generated entry. The reverse index
 * ({@link SourceInfo.reverseMappings}) only knows where entries start, so on its own it can't
 * tell whether an original position falls inside a range mapping.
 *
 * Each record holds the original start and the interpolated end of one range mapping, so
 * lookups don't have to interpolate again on every query. The records of a source are sorted
 * by start position and carry the running maximum end, so the range mappings covering a
 * position can be found with a binary search plus a short backwards scan, without walking
 * every mapping.
 */
interface RangeMappingRecord {
  /** Index of the range mapping's entry in {@link SourceMap.mappings}. */
  mappingIndex: number;
  // Those are cache to avoid recalculating the interpolation
  // every time we need such kind of information.
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  /**
   * The furthest end position of this record and all records preceding it in the (start
   * position ordered) list. Range mappings may overlap, so this is what bounds the backwards
   * scan in {@link SourceMap.findCoveringRangeMappings}.
   */
  maxEndLine: number;
  maxEndColumn: number;
}

interface SourceInfo {
  sourceURL: Platform.DevToolsPath.UrlString;
  content: string|null;
  ignoreListHint: boolean;
  reverseMappings: number[]|null;
  rangeMappings: RangeMappingRecord[]|null;
}

export const enum SourceMapProvenance {
  CDP = 'cdp',
  EXTENSION = 'extension',
  USER = 'user',
}

export class SourceMap {
  static retainRawSourceMaps = false;

  #json: SourceMapV3|null;
  readonly #compiledURL: Platform.DevToolsPath.UrlString;
  readonly #sourceMappingURL: Platform.DevToolsPath.UrlString;
  readonly #baseURL: Platform.DevToolsPath.UrlString;
  #mappings: SourceMapEntry[]|null = null;
  #hasRangeMappings = false;

  readonly #sourceInfos: SourceInfo[] = [];
  readonly #sourceInfoByURL = new Map<Platform.DevToolsPath.UrlString, SourceInfo>();

  readonly #script?: Script;
  #scopesInfo: SourceMapScopesInfo|null = null;

  readonly #debugId?: DebugId;
  readonly #sourceRoot?: string;

  #scopesFallbackPromise?: Promise<void>;
  readonly #console: Common.Console.Console;
  readonly #provenance: SourceMapProvenance;

  /**
   * Implements Source Map V3 model. See https://github.com/google/closure-compiler/wiki/Source-Maps
   * for format description.
   */
  constructor(compiledURL: Platform.DevToolsPath.UrlString, sourceMappingURL: Platform.DevToolsPath.UrlString,
              payload: SourceMapV3, console: Common.Console.Console, script?: Script,
              provenance: SourceMapProvenance = SourceMapProvenance.CDP) {
    this.#json = payload;
    this.#script = script;
    this.#compiledURL = compiledURL;
    this.#sourceMappingURL = sourceMappingURL;
    this.#baseURL = (Common.ParsedURL.schemeIs(sourceMappingURL, 'data:')) ? compiledURL : sourceMappingURL;
    this.#debugId = 'debugId' in payload ? (payload.debugId as DebugId | undefined) : undefined;
    this.#sourceRoot = 'sourceRoot' in payload ? payload.sourceRoot : undefined;
    this.#console = console;
    this.#provenance = provenance;

    if ('sections' in this.#json) {
      if (this.#json.sections.find(section => 'url' in section)) {
        this.#console.warn(`SourceMap "${sourceMappingURL}" contains unsupported "URL" field in one of its sections.`);
      }
    }
    this.#eachSection(this.#parseSources.bind(this));
  }

  provenance(): SourceMapProvenance {
    return this.#provenance;
  }

  json(): SourceMapV3|null {
    return this.#json;
  }

  augmentWithScopes(scriptUrl: Platform.DevToolsPath.UrlString, ranges: NamedFunctionRange[]): void {
    this.#ensureSourceMapProcessed();
    if (this.#json && this.#json.version > 3) {
      throw new Error('Only support augmenting source maps up to version 3.');
    }
    // Ensure scriptUrl is associated with sourceMap sources
    const sourceIdx = this.#sourceIndex(scriptUrl);
    if (sourceIdx >= 0) {
      if (!this.#scopesInfo || this.#scopesFallbackPromise !== undefined) {
        // First time seeing this sourcemap, create an new empty scopesInfo object.
        // Also reset the fallback scope info since the extension will provide it.
        this.#scopesInfo = new SourceMapScopesInfo(this, {scopes: [], ranges: []});
        this.#scopesFallbackPromise = undefined;
      }
      if (!this.#scopesInfo.hasOriginalScopes(sourceIdx)) {
        const originalScopes = buildOriginalScopes(ranges);
        this.#scopesInfo.addOriginalScopesAtIndex(sourceIdx, originalScopes);
      }
    } else {
      throw new Error(`Could not find sourceURL ${scriptUrl} in sourceMap`);
    }
  }

  #sourceIndex(sourceURL: Platform.DevToolsPath.UrlString): number {
    return this.#sourceInfos.findIndex(info => info.sourceURL === sourceURL);
  }

  compiledURL(): Platform.DevToolsPath.UrlString {
    return this.#compiledURL;
  }

  url(): Platform.DevToolsPath.UrlString {
    return this.#sourceMappingURL;
  }

  debugId(): DebugId|null {
    return this.#debugId ?? null;
  }

  sourceRoot(): string|undefined {
    return this.#sourceRoot;
  }

  sourceURLForSourceIndex(index: number): Platform.DevToolsPath.UrlString|undefined {
    return this.#sourceInfos[index]?.sourceURL;
  }

  sourceURLs(): Platform.DevToolsPath.UrlString[] {
    return [...this.#sourceInfoByURL.keys()];
  }

  embeddedContentByURL(sourceURL: Platform.DevToolsPath.UrlString): string|null {
    const entry = this.#sourceInfoByURL.get(sourceURL);
    if (!entry) {
      return null;
    }
    return entry.content;
  }

  hasScopeInfo(): boolean {
    this.#ensureSourceMapProcessed();
    return this.#scopesInfo !== null && !this.#scopesInfo.isEmpty();
  }

  /**
   * True iff the scopes come from the source map itself (encoded `scopes`), not from the AST fallback or from an
   * extension.
   */
  hasEncodedScopeInfo(): boolean {
    this.#ensureSourceMapProcessed();
    return this.#scopesInfo !== null && this.#scopesFallbackPromise === undefined &&
        this.#scopesInfo.hasGeneratedRanges();
  }

  waitForScopeInfo(): Promise<void> {
    this.#ensureSourceMapProcessed();
    return this.#scopesFallbackPromise ?? Promise.resolve();
  }

  findEntry(lineNumber: number, columnNumber: number): SourceMapEntry|null {
    this.#ensureSourceMapProcessed();
    const mappings = this.mappings();
    const index = Platform.ArrayUtilities.upperBound(
        mappings, undefined, (_, entry) => lineNumber - entry.lineNumber || columnNumber - entry.columnNumber);
    if (!index) {
      return null;
    }
    const entry = mappings[index - 1];
    if (!entry.isRangeMapping || (entry.lineNumber === lineNumber && entry.columnNumber === columnNumber)) {
      return entry;
    }
    // A range mapping covers the generated code character by character, so report the
    // position the queried character maps to rather than the start of the range. The name,
    // if any, describes the token at the start and does not carry over.
    const sourcePosition = interpolateOriginalPosition(entry, lineNumber, columnNumber);
    return new SourceMapEntry(lineNumber, columnNumber, entry.sourceIndex, entry.sourceURL, sourcePosition.lineNumber,
                              sourcePosition.columnNumber, undefined, true);
  }

  /**
   * Returns the entry at the given position but only if an entry exists for that exact position.
   * A range mapping maps every position it covers exactly, so those positions count as exact too.
   */
  findEntryExact(lineNumber: number, columnNumber: number): SourceMapEntry|null {
    const entry = this.findEntry(lineNumber, columnNumber);
    if (entry?.lineNumber === lineNumber && entry.columnNumber === columnNumber) {
      return entry;
    }
    return null;
  }

  findEntryRanges(lineNumber: number, columnNumber: number): {
    range: TextUtils.TextRange.TextRange,
    sourceRange: TextUtils.TextRange.TextRange,
    sourceURL: Platform.DevToolsPath.UrlString,
  }|null {
    const mappings = this.mappings();
    const endIndex = Platform.ArrayUtilities.upperBound(
        mappings, undefined, (_, entry) => lineNumber - entry.lineNumber || columnNumber - entry.columnNumber);
    if (!endIndex) {
      // If the line and column are preceding all the entries, then there is nothing to map.
      return null;
    }
    // startIndex must be within mappings range because endIndex must be not falsy
    const startIndex = endIndex - 1;
    const sourceURL = mappings[startIndex].sourceURL;
    if (!sourceURL) {
      return null;
    }

    // Let us compute the range that contains the source position in the compiled code.
    const endLine = endIndex < mappings.length ? mappings[endIndex].lineNumber : UNBOUNDED;
    const endColumn = endIndex < mappings.length ? mappings[endIndex].columnNumber : UNBOUNDED;
    const range = new TextUtils.TextRange.TextRange(
        mappings[startIndex].lineNumber, mappings[startIndex].columnNumber, endLine, endColumn);

    if (mappings[startIndex].isRangeMapping) {
      // A range mapping covers the original code character by character, so the original
      // range has the exact same shape as the generated one and there's nothing to look up.
      const sourceEnd = endIndex < mappings.length ?
          interpolateOriginalPosition(mappings[startIndex], endLine, endColumn) :
          {lineNumber: endLine, columnNumber: endColumn};
      const sourceRange = new TextUtils.TextRange.TextRange(mappings[startIndex].sourceLineNumber,
                                                            mappings[startIndex].sourceColumnNumber,
                                                            sourceEnd.lineNumber, sourceEnd.columnNumber);
      return {range, sourceRange, sourceURL};
    }

    // Now try to find the corresponding token in the original code.
    const reverseMappings = this.#reversedMappings(sourceURL);
    const startSourceLine = mappings[startIndex].sourceLineNumber;
    const startSourceColumn = mappings[startIndex].sourceColumnNumber;
    const endReverseIndex = Platform.ArrayUtilities.upperBound(
        reverseMappings, undefined,
        (_, i) => startSourceLine - mappings[i].sourceLineNumber || startSourceColumn - mappings[i].sourceColumnNumber);
    if (!endReverseIndex) {
      return null;
    }
    const endSourceLine = endReverseIndex < reverseMappings.length ?
        mappings[reverseMappings[endReverseIndex]].sourceLineNumber :
        UNBOUNDED;
    const endSourceColumn = endReverseIndex < reverseMappings.length ?
        mappings[reverseMappings[endReverseIndex]].sourceColumnNumber :
        UNBOUNDED;

    const sourceRange =
        new TextUtils.TextRange.TextRange(startSourceLine, startSourceColumn, endSourceLine, endSourceColumn);
    return {range, sourceRange, sourceURL};
  }

  /**
   * @returns the range mappings of {@link sourceURL} that may overlap the original positions
   *          from {@link fromLine}:{@link fromColumn} up to {@link toLine}:{@link toColumn},
   *          ordered by their start position. These are all the range mappings that start at
   *          or before the `to` position and end after the `from` one, plus possibly some that
   *          end earlier, so callers still have to check each record.
   */
  #findCandidateRangeMappings(sourceURL: Platform.DevToolsPath.UrlString, fromLine: number, fromColumn: number,
                              toLine: number, toColumn: number): RangeMappingRecord[] {
    this.#ensureSourceMapProcessed();
    const records = this.#sourceInfoByURL.get(sourceURL)?.rangeMappings;
    if (!records) {
      return [];
    }
    // The records are ordered by start position, so everything before `index` starts at or
    // before the `to` position. They may overlap though, so walk backwards from there and use
    // `maxEnd` to stop as soon as none of the remaining records can still reach past the
    // `from` position.
    let index = Platform.ArrayUtilities.upperBound(
        records, undefined, (_, record) => comparePositions(toLine, toColumn, record.startLine, record.startColumn));
    const candidates: RangeMappingRecord[] = [];
    while (index > 0) {
      const record = records[--index];
      if (comparePositions(fromLine, fromColumn, record.maxEndLine, record.maxEndColumn) >= 0) {
        break;
      }
      candidates.unshift(record);
    }
    return candidates;
  }

  /**
   * @returns the range mappings of {@link sourceURL} that cover the given original position,
   *          ordered by their start position.
   */
  #findCoveringRangeMappings(sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number,
                             columnNumber: number): RangeMappingRecord[] {
    return this.#findCandidateRangeMappings(sourceURL, lineNumber, columnNumber, lineNumber, columnNumber)
        .filter(record => comparePositions(lineNumber, columnNumber, record.endLine, record.endColumn) < 0);
  }

  /**
   * @returns the entry describing the given original position within the range mapping, which
   *          is the range mapping's own entry if the position is exactly where it starts, and
   *          a synthesized one otherwise.
   */
  #reverseEntryForRangeMapping(record: RangeMappingRecord, lineNumber: number, columnNumber: number): SourceMapEntry {
    const entry = this.mappings()[record.mappingIndex];
    if (entry.sourceLineNumber === lineNumber && entry.sourceColumnNumber === columnNumber) {
      return entry;
    }
    const generated = interpolateGeneratedPosition(entry, lineNumber, columnNumber);
    return new SourceMapEntry(generated.lineNumber, generated.columnNumber, entry.sourceIndex, entry.sourceURL,
                              lineNumber, columnNumber, undefined, true);
  }

  /**
   * @returns the indices of the reverse mappings to report for the given original position,
   *          given the range mappings that cover it. Once a range mapping maps the position
   *          exactly, entries that merely precede it are no longer equivalent to it, and the
   *          range mappings themselves are reported separately.
   */
  #filterReverseIndices(indices: number[], lineNumber: number, columnNumber: number): number[] {
    const mappings = this.mappings();
    return indices.filter(index => {
      const entry = mappings[index];
      return !entry.isRangeMapping && entry.sourceLineNumber === lineNumber &&
          entry.sourceColumnNumber === columnNumber;
    });
  }

  sourceLineMapping(sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number, columnNumber: number):
      SourceMapEntry|null {
    // The entries include the start of every range mapping, as that is an entry like any
    // other. This is harmless: on the line it starts on, a range mapping always contributes
    // a candidate that is at least as good as its start, namely the start itself if the
    // column is at or before it, and a position closer to the column otherwise.
    const fromEntries = this.#sourceLineMappingFromEntries(sourceURL, lineNumber, columnNumber);
    const fromRangeMappings = this.#sourceLineMappingFromRangeMappings(sourceURL, lineNumber, columnNumber);
    if (fromEntries === null || fromRangeMappings === null) {
      return fromEntries ?? fromRangeMappings;
    }
    return betterSourceLineCandidate(fromEntries, fromRangeMappings, columnNumber);
  }

  /**
   * @returns the position on the requested original line that the range mappings covering
   *          that line map, picked by the same rule {@link sourceLineMapping} applies to the
   *          regular entries.
   */
  #sourceLineMappingFromRangeMappings(sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number,
                                      columnNumber: number): SourceMapEntry|null {
    let best: SourceMapEntry|null = null;
    for (const record of this.#findCandidateRangeMappings(sourceURL, lineNumber, 0, lineNumber, UNBOUNDED)) {
      const column = rangeMappingColumnOnLine(record, lineNumber, columnNumber);
      if (column === null) {
        continue;
      }
      const candidate = this.#reverseEntryForRangeMapping(record, lineNumber, column);
      best = best === null ? candidate : betterSourceLineCandidate(best, candidate, columnNumber);
    }
    return best;
  }

  #sourceLineMappingFromEntries(sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number,
                                columnNumber: number): SourceMapEntry|null {
    const mappings = this.mappings();
    const reverseMappings = this.#reversedMappings(sourceURL);
    const first = Platform.ArrayUtilities.lowerBound(reverseMappings, lineNumber, lineComparator);
    const last = Platform.ArrayUtilities.upperBound(reverseMappings, lineNumber, lineComparator);
    if (first >= reverseMappings.length || mappings[reverseMappings[first]].sourceLineNumber !== lineNumber) {
      return null;
    }
    const columnMappings = reverseMappings.slice(first, last);
    if (!columnMappings.length) {
      return null;
    }
    const index = Platform.ArrayUtilities.lowerBound(
        columnMappings, columnNumber, (columnNumber, i) => columnNumber - mappings[i].sourceColumnNumber);
    return index >= columnMappings.length ? mappings[columnMappings[columnMappings.length - 1]] :
                                            mappings[columnMappings[index]];

    function lineComparator(lineNumber: number, i: number): number {
      return lineNumber - mappings[i].sourceLineNumber;
    }
  }

  #findReverseIndices(sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number, columnNumber: number): number[] {
    const mappings = this.mappings();
    const reverseMappings = this.#reversedMappings(sourceURL);
    const endIndex = Platform.ArrayUtilities.upperBound(
        reverseMappings, undefined,
        (_, i) => lineNumber - mappings[i].sourceLineNumber || columnNumber - mappings[i].sourceColumnNumber);
    let startIndex = endIndex;
    while (startIndex > 0 &&
           mappings[reverseMappings[startIndex - 1]].sourceLineNumber ===
               mappings[reverseMappings[endIndex - 1]].sourceLineNumber &&
           mappings[reverseMappings[startIndex - 1]].sourceColumnNumber ===
               mappings[reverseMappings[endIndex - 1]].sourceColumnNumber) {
      --startIndex;
    }

    return reverseMappings.slice(startIndex, endIndex);
  }

  findReverseEntries(
      sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number, columnNumber: number,
      filterContiguous = false): SourceMapEntry[] {
    const mappings = this.mappings();
    const covering = this.#findCoveringRangeMappings(sourceURL, lineNumber, columnNumber);
    let indices = this.#findReverseIndices(sourceURL, lineNumber, columnNumber);
    if (covering.length > 0) {
      indices = this.#filterReverseIndices(indices, lineNumber, columnNumber);
    }
    if (filterContiguous) {
      indices = indices.filter((index, i) => i === 0 || index !== indices[i - 1] + 1);
    }
    return [
      ...indices.map(i => mappings[i]),
      ...covering.map(record => this.#reverseEntryForRangeMapping(record, lineNumber, columnNumber)),
    ];
  }

  findReverseRanges(sourceURL: Platform.DevToolsPath.UrlString, lineNumber: number, columnNumber: number):
      TextUtils.TextRange.TextRange[] {
    const mappings = this.mappings();
    const covering = this.#findCoveringRangeMappings(sourceURL, lineNumber, columnNumber);
    let indices = this.#findReverseIndices(sourceURL, lineNumber, columnNumber);
    if (covering.length > 0) {
      indices = this.#filterReverseIndices(indices, lineNumber, columnNumber);
    }
    const ranges: TextUtils.TextRange.TextRange[] = [];

    for (let i = 0; i < indices.length; ++i) {
      const startIndex = indices[i];

      // Merge adjacent ranges.
      let endIndex = startIndex + 1;
      while (i + 1 < indices.length && endIndex === indices[i + 1]) {
        ++endIndex;
        ++i;
      }

      // Source maps don't contain end positions for entries, but each entry is assumed to
      // span until the following entry. This doesn't work however in case of the last
      // entry, where there's no following entry. We also don't know the number of lines
      // and columns in the original source code (which might not be available at all), so
      // for that case we store the maximum signed 32-bit integer, which is definitely going
      // to be larger than any script we can process and can safely be serialized as part of
      // the skip list we send to V8 with `Debugger.stepOver` (http://crbug.com/1305956).
      const startLine = mappings[startIndex].lineNumber;
      const startColumn = mappings[startIndex].columnNumber;
      const endLine = endIndex < mappings.length ? mappings[endIndex].lineNumber : UNBOUNDED;
      const endColumn = endIndex < mappings.length ? mappings[endIndex].columnNumber : UNBOUNDED;
      ranges.push(new TextUtils.TextRange.TextRange(startLine, startColumn, endLine, endColumn));
    }

    for (const record of covering) {
      // A range mapping maps the generated code character by character, so a single original
      // character corresponds to a single generated character rather than to the whole span
      // between this entry and the next one.
      const {lineNumber: line, columnNumber: column} =
          interpolateGeneratedPosition(mappings[record.mappingIndex], lineNumber, columnNumber);
      ranges.push(new TextUtils.TextRange.TextRange(line, column, line, column + 1));
    }
    if (covering.length > 0) {
      ranges.sort(TextUtils.TextRange.TextRange.comparator);
    }

    return ranges;
  }

  /**
   * @returns the ranges of the source identified by the {@link sourceURL} that are covered by
   *          a range mapping, considered `[start,end[`. A range mapping that reaches until the
   *          end of the generated code ends at {@link UNBOUNDED}, as the length of the original
   *          source is not necessarily known.
   */
  rangeMappedSourceRanges(sourceURL: Platform.DevToolsPath.UrlString): TextUtils.TextRange.TextRange[] {
    this.#ensureSourceMapProcessed();
    const records = this.#sourceInfoByURL.get(sourceURL)?.rangeMappings ?? [];
    return records.map(record => new TextUtils.TextRange.TextRange(record.startLine, record.startColumn, record.endLine,
                                                                   record.endColumn));
  }

  mappings(): SourceMapEntry[] {
    this.#ensureSourceMapProcessed();
    return this.#mappings ?? [];
  }

  /**
   * If the source map does not contain scope information by itself (e.g. "scopes proposal"
   * or "pasta" scopes), then we'll use this getter to calculate basic function name information from
   * the AST and mappings.
   */
  async #buildScopesFallback(): Promise<SourceMapScopesInfo|null> {
    const scopeTreeAndText = this.#script ? await scopeTreeForScript(this.#script) : null;
    if (!scopeTreeAndText) {
      return null;
    }

    const {scopeTree, text} = scopeTreeAndText;
    return SourceMapScopesInfo.createFromAst(this, scopeTree, text);
  }

  #reversedMappings(sourceURL: Platform.DevToolsPath.UrlString): number[] {
    this.#ensureSourceMapProcessed();
    return this.#sourceInfoByURL.get(sourceURL)?.reverseMappings ?? [];
  }

  #ensureSourceMapProcessed(): void {
    if (this.#mappings === null) {
      this.#mappings = [];
      try {
        this.#eachSection(this.#parseMap.bind(this));
        if (!this.hasScopeInfo()) {
          this.#scopesFallbackPromise = this.#buildScopesFallback().then(info => {
            this.#scopesInfo = info;
          });
        }
      } catch (e) {
        console.error('Failed to parse source map', e);
        this.#mappings = [];
      }

      // As per spec, mappings are not necessarily sorted.
      this.mappings().sort(SourceMapEntry.compare);

      this.#computeReverseMappings(this.#mappings);
      if (this.#hasRangeMappings) {
        this.#computeRangeMappingRecords(this.#mappings);
      }
    }

    if (!SourceMap.retainRawSourceMaps) {
      this.#json = null;
    }
  }

  #computeReverseMappings(mappings: SourceMapEntry[]): void {
    const reverseMappingsPerUrl = new Map<Platform.DevToolsPath.UrlString, number[]>();
    for (let i = 0; i < mappings.length; i++) {
      const entryUrl = mappings[i]?.sourceURL;
      if (!entryUrl) {
        continue;
      }
      let reverseMap = reverseMappingsPerUrl.get(entryUrl);
      if (!reverseMap) {
        reverseMap = [];
        reverseMappingsPerUrl.set(entryUrl, reverseMap);
      }
      reverseMap.push(i);
    }

    for (const [url, reverseMap] of reverseMappingsPerUrl.entries()) {
      const info = this.#sourceInfoByURL.get(url);
      if (!info) {
        continue;
      }
      reverseMap.sort(sourceMappingComparator);
      info.reverseMappings = reverseMap;
    }

    function sourceMappingComparator(indexA: number, indexB: number): number {
      const a = mappings[indexA];
      const b = mappings[indexB];
      return a.sourceLineNumber - b.sourceLineNumber || a.sourceColumnNumber - b.sourceColumnNumber ||
          a.lineNumber - b.lineNumber || a.columnNumber - b.columnNumber;
    }
  }

  /**
   * Builds, per source, the {@link RangeMappingRecord}s of the range mappings covering that
   * source, ordered by original start position. Expects `mappings` to be sorted by generated
   * position, since a range mapping extends until the next generated entry.
   */
  #computeRangeMappingRecords(mappings: SourceMapEntry[]): void {
    const rangeMappingsPerUrl = new Map<Platform.DevToolsPath.UrlString, RangeMappingRecord[]>();
    for (let i = 0; i < mappings.length; i++) {
      const entry = mappings[i];
      const entryUrl = entry?.sourceURL;
      if (!entryUrl || !entry.isRangeMapping) {
        continue;
      }
      const next = mappings[i + 1];
      const end = next ? interpolateOriginalPosition(entry, next.lineNumber, next.columnNumber) :
                         {lineNumber: UNBOUNDED, columnNumber: UNBOUNDED};
      let records = rangeMappingsPerUrl.get(entryUrl);
      if (!records) {
        records = [];
        rangeMappingsPerUrl.set(entryUrl, records);
      }
      records.push({
        mappingIndex: i,
        startLine: entry.sourceLineNumber,
        startColumn: entry.sourceColumnNumber,
        endLine: end.lineNumber,
        endColumn: end.columnNumber,
        maxEndLine: end.lineNumber,
        maxEndColumn: end.columnNumber,
      });
    }

    for (const [url, records] of rangeMappingsPerUrl.entries()) {
      const info = this.#sourceInfoByURL.get(url);
      if (!info) {
        continue;
      }
      records.sort((a, b) => comparePositions(a.startLine, a.startColumn, b.startLine, b.startColumn));
      let maxEndLine = -1;
      let maxEndColumn = -1;
      for (const record of records) {
        if (comparePositions(record.endLine, record.endColumn, maxEndLine, maxEndColumn) > 0) {
          maxEndLine = record.endLine;
          maxEndColumn = record.endColumn;
        }
        record.maxEndLine = maxEndLine;
        record.maxEndColumn = maxEndColumn;
      }
      info.rangeMappings = records;
    }
  }

  #eachSection(callback: (arg0: SourceMapV3Object, arg1: number, arg2: number, arg3: number) => void): void {
    if (!this.#json) {
      return;
    }
    if ('sections' in this.#json) {
      let sourcesIndex = 0;
      for (const section of this.#json.sections) {
        if ('map' in section) {
          callback(section.map, sourcesIndex, section.offset.line, section.offset.column);
          sourcesIndex += section.map.sources.length;
        }
      }
    } else {
      callback(this.#json, 0, 0, 0);
    }
  }

  #parseSources(sourceMap: SourceMapV3Object): void {
    const sourceRoot = sourceMap.sourceRoot ?? '';
    const ignoreList = new Set(sourceMap.ignoreList ?? sourceMap.x_google_ignoreList);
    for (let i = 0; i < sourceMap.sources.length; ++i) {
      let href = sourceMap.sources[i];
      // The source map v3 proposal says to prepend the sourceRoot to the source URL
      // and if the resulting URL is not absolute, then resolve the source URL against
      // the source map URL. Prepending the sourceRoot (if one exists) is not likely to
      // be meaningful or useful if the source URL is already absolute though. In this
      // case, use the source URL as is without prepending the sourceRoot.
      if (Common.ParsedURL.ParsedURL.isRelativeURL(href)) {
        if (sourceRoot && !sourceRoot.endsWith('/') && href && !href.startsWith('/')) {
          href = sourceRoot.concat('/', href);
        } else {
          href = sourceRoot.concat(href);
        }
      }
      const url =
          Common.ParsedURL.ParsedURL.completeURL(this.#baseURL, href) || (href as Platform.DevToolsPath.UrlString);
      const source = sourceMap.sourcesContent?.[i];
      const sourceInfo: SourceInfo = {
        sourceURL: url,
        content: source ?? null,
        ignoreListHint: ignoreList.has(i),
        reverseMappings: null,
        rangeMappings: null,
      };
      this.#sourceInfos.push(sourceInfo);
      if (!this.#sourceInfoByURL.has(url)) {
        this.#sourceInfoByURL.set(url, sourceInfo);
      }
    }
  }

  #parseMap(map: SourceMapV3Object, baseSourceIndex: number, baseLineNumber: number, baseColumnNumber: number): void {
    let sourceIndex = baseSourceIndex;
    let lineNumber = baseLineNumber;
    let columnNumber = baseColumnNumber;
    let sourceLineNumber = 0;
    let sourceColumnNumber = 0;
    let nameIndex = 0;
    const names = map.names ?? [];
    const tokenIter = new TokenIterator(map.mappings);
    let sourceURL: Platform.DevToolsPath.UrlString|undefined = this.#sourceInfos[sourceIndex]?.sourceURL;

    // For every line of this section, the index of its first entry in `mappings` and the
    // number of entries on that line. The `rangeMappings` field addresses entries by their
    // index within a line, so this is what resolves those indices below.
    const lineStarts: number[] = [];
    const lineCounts: number[] = [];
    const mappings = this.mappings();
    const pushEntry = (entry: SourceMapEntry): void => {
      const line = entry.lineNumber - baseLineNumber;
      if (lineCounts[line] === undefined) {
        lineStarts[line] = mappings.length;
        lineCounts[line] = 0;
      }
      lineCounts[line]++;
      mappings.push(entry);
    };

    while (true) {
      if (tokenIter.peek() === ',') {
        tokenIter.next();
      } else {
        while (tokenIter.peek() === ';') {
          lineNumber += 1;
          columnNumber = 0;
          tokenIter.next();
        }
        if (!tokenIter.hasNext()) {
          break;
        }
      }

      columnNumber += tokenIter.nextVLQ();
      if (!tokenIter.hasNext() || this.#isSeparator(tokenIter.peek())) {
        pushEntry(new SourceMapEntry(lineNumber, columnNumber));
        continue;
      }

      const sourceIndexDelta = tokenIter.nextVLQ();
      if (sourceIndexDelta) {
        sourceIndex += sourceIndexDelta;
        sourceURL = this.#sourceInfos[sourceIndex]?.sourceURL;
      }
      sourceLineNumber += tokenIter.nextVLQ();
      sourceColumnNumber += tokenIter.nextVLQ();

      if (!tokenIter.hasNext() || this.#isSeparator(tokenIter.peek())) {
        pushEntry(
            new SourceMapEntry(lineNumber, columnNumber, sourceIndex, sourceURL, sourceLineNumber, sourceColumnNumber));
        continue;
      }

      nameIndex += tokenIter.nextVLQ();
      pushEntry(new SourceMapEntry(lineNumber, columnNumber, sourceIndex, sourceURL, sourceLineNumber,
                                   sourceColumnNumber, names[nameIndex]));
    }

    this.#markRangeMappings(map, lineStarts, lineCounts);

    if (!this.#scopesInfo) {
      this.#scopesInfo = new SourceMapScopesInfo(this, {scopes: [], ranges: []});
    }
    if (map.scopes || map.ranges) {
      const {scopes, ranges} = ScopesCodec.decode(
          map as ScopesCodec.SourceMapJson,
          {mode: ScopesCodec.DecodeMode.LAX, generatedOffset: {line: baseLineNumber, column: baseColumnNumber}});
      this.#scopesInfo.addOriginalScopes(scopes.length ? scopes : new Array(map.sources.length).fill(null));
      this.#scopesInfo.addGeneratedRanges(ranges);
    } else if (map.x_com_bloomberg_sourcesFunctionMappings) {
      const originalScopes = this.#parseBloombergScopes(map);
      this.#scopesInfo.addOriginalScopes(originalScopes);
    } else {
      // Keep the OriginalScope[] tree array consistent with sources.
      this.#scopesInfo.addOriginalScopes(new Array(map.sources.length).fill(null));
    }
  }

  /**
   * Marks the entries of the section that was just parsed which the `rangeMappings` field of
   * that section points at.
   *
   * A malformed field never invalidates the SourceMap: a field that can't be decoded is
   * ignored altogether, and indices that don't point at a mapping with an original position
   * are skipped.
   *
   * @param lineStarts index in `mappings` of the first entry of each line of the section.
   * @param lineCounts number of entries on each line of the section.
   */
  #markRangeMappings(map: SourceMapV3Object, lineStarts: number[], lineCounts: number[]): void {
    if (typeof map.rangeMappings !== 'string') {
      return;
    }
    let rangeMappings: number[][];
    try {
      rangeMappings = decodeRangeMappings(map.rangeMappings);
    } catch {
      return;
    }

    const mappings = this.mappings();
    for (let line = 0; line < rangeMappings.length; ++line) {
      for (const index of rangeMappings[line]) {
        if (index >= (lineCounts[line] ?? 0)) {
          // The indices are sorted, so the rest of the line is out of bounds as well.
          break;
        }
        const mappingIndex = lineStarts[line] + index;
        if (mappings[mappingIndex].sourceURL === undefined) {
          continue;
        }
        mappings[mappingIndex] = asRangeMapping(mappings[mappingIndex]);
        this.#hasRangeMappings = true;
      }
    }
  }

  #parseBloombergScopes(map: SourceMapV3Object): Array<ScopesCodec.OriginalScope[]|null> {
    const scopeList = map.x_com_bloomberg_sourcesFunctionMappings;
    if (!scopeList) {
      throw new Error('Cant decode pasta scopes without x_com_bloomberg_sourcesFunctionMappings field');
    } else if (scopeList.length !== map.sources.length) {
      throw new Error(`x_com_bloomberg_sourcesFunctionMappings must have ${map.sources.length} scope trees`);
    }
    const names = map.names ?? [];

    return scopeList.map(rawScopes => {
      if (!rawScopes) {
        return null;
      }
      const ranges = decodePastaRanges(rawScopes, names);
      return buildOriginalScopes(ranges);
    });
  }

  #isSeparator(char: string): boolean {
    return char === ',' || char === ';';
  }

  /**
   * Finds all the reverse mappings that intersect with the given `textRange` within the
   * source entity identified by the `url`. If the `url` does not have any reverse mappings
   * within this source map, an empty array is returned.
   *
   * @param url the URL of the source entity to query.
   * @param textRange the range of text within the entity to check, considered `[start,end[`.
   * @returns the list of ranges in the generated file that map to locations overlapping the
   *          {@link textRange} in the source file identified by the {@link url}, or `[]`
   *          if the {@link url} does not identify an entity in this source map.
   */
  reverseMapTextRanges(url: Platform.DevToolsPath.UrlString, textRange: TextUtils.TextRange.TextRange):
      TextUtils.TextRange.TextRange[] {
    const reverseMappings = this.#reversedMappings(url);
    const mappings = this.mappings();
    if (reverseMappings.length === 0) {
      return [];
    }

    // Range mappings map the original code character by character, so instead of the span
    // between their entry and the next one they contribute the exact image of the part of
    // the `textRange` they cover, and nothing at all if they don't overlap it.
    const intersections = this.#intersectRangeMappings(url, textRange);

    // Determine the first reverse mapping that contains the starting point of the `textRange`.
    let startReverseIndex =
        Platform.ArrayUtilities.lowerBound(reverseMappings, textRange, ({startLine, startColumn}, index) => {
          const {sourceLineNumber, sourceColumnNumber} = mappings[index];
          return startLine - sourceLineNumber || startColumn - sourceColumnNumber;
        });

    // Check if the current mapping does not start on the exact start of the `textRange`, and if
    // so we know that a previous mapping entry (if any) would also overlap. If we reach the end
    // of the reverse mappings table, we just take the last entry and report that.
    while (startReverseIndex === reverseMappings.length ||
           startReverseIndex > 0 &&
               comparePositions(mappings[reverseMappings[startReverseIndex]].sourceLineNumber,
                                mappings[reverseMappings[startReverseIndex]].sourceColumnNumber, textRange.startLine,
                                textRange.startColumn) > 0) {
      startReverseIndex--;
    }

    // Determine the last reverse mapping that contains the end point of the `textRange`.
    let endReverseIndex = startReverseIndex + 1;
    for (; endReverseIndex < reverseMappings.length; ++endReverseIndex) {
      const {sourceLineNumber, sourceColumnNumber} = mappings[reverseMappings[endReverseIndex]];
      if (sourceLineNumber < textRange.endLine ||
          (sourceLineNumber === textRange.endLine && sourceColumnNumber < textRange.endColumn)) {
        continue;
      }
      break;
    }

    // Create the ranges...
    const ranges = [];
    for (let reverseIndex = startReverseIndex; reverseIndex < endReverseIndex; ++reverseIndex) {
      const startIndex = reverseMappings[reverseIndex], endIndex = startIndex + 1;
      if (mappings[startIndex].isRangeMapping) {
        continue;
      }
      const range = TextUtils.TextRange.TextRange.createUnboundedFromLocation(
          mappings[startIndex].lineNumber, mappings[startIndex].columnNumber);
      if (endIndex < mappings.length) {
        range.endLine = mappings[endIndex].lineNumber;
        range.endColumn = mappings[endIndex].columnNumber;
      }
      ranges.push(range);
    }
    for (const {record, intersection} of intersections) {
      const entry = mappings[record.mappingIndex];
      const start = interpolateGeneratedPosition(entry, intersection.startLine, intersection.startColumn);
      // The last range mapping runs up to the end of the source, so an unbounded query ends
      // unbounded too, and that end must not be interpolated.
      const end = intersection.endLine === UNBOUNDED ?
          {lineNumber: UNBOUNDED, columnNumber: UNBOUNDED} :
          interpolateGeneratedPosition(entry, intersection.endLine, intersection.endColumn);
      ranges.push(
          new TextUtils.TextRange.TextRange(start.lineNumber, start.columnNumber, end.lineNumber, end.columnNumber));
    }

    if (ranges.length === 0) {
      return [];
    }

    // ...sort them...
    ranges.sort(TextUtils.TextRange.TextRange.comparator);

    // ...and ensure they are maximally merged.
    let j = 0;
    for (let i = 1; i < ranges.length; ++i) {
      if (ranges[j].immediatelyPrecedes(ranges[i])) {
        ranges[j].endLine = ranges[i].endLine;
        ranges[j].endColumn = ranges[i].endColumn;
      } else {
        ranges[++j] = ranges[i];
      }
    }
    ranges.length = j + 1;

    return ranges;
  }

  /**
   * @returns the range mappings of {@link url} that overlap the {@link textRange}, each with
   *          the part of the {@link textRange} it covers.
   */
  #intersectRangeMappings(url: Platform.DevToolsPath.UrlString, textRange: TextUtils.TextRange.TextRange):
      Array<{record: RangeMappingRecord, intersection: TextUtils.TextRange.TextRange}> {
    const intersections = [];
    for (const record of this.#findCandidateRangeMappings(url, textRange.startLine, textRange.startColumn,
                                                          textRange.endLine, textRange.endColumn)) {
      const intersection = intersectRangeMapping(record, textRange);
      if (intersection) {
        intersections.push({record, intersection});
      }
    }
    return intersections;
  }

  mapsOrigin(): boolean {
    const mappings = this.mappings();
    if (mappings.length > 0) {
      const firstEntry = mappings[0];
      return firstEntry?.lineNumber === 0 || firstEntry.columnNumber === 0;
    }
    return false;
  }

  hasIgnoreListHint(sourceURL: Platform.DevToolsPath.UrlString): boolean {
    return this.#sourceInfoByURL.get(sourceURL)?.ignoreListHint ?? false;
  }

  /**
   * Returns a list of ranges in the generated script for original sources that
   * match a predicate. Each range is a [begin, end) pair, meaning that code at
   * the beginning location, up to but not including the end location, matches
   * the predicate.
   */
  findRanges(predicate: (sourceURL: Platform.DevToolsPath.UrlString) => boolean, options?: {isStartMatching: boolean}):
      TextUtils.TextRange.TextRange[] {
    const mappings = this.mappings();
    const ranges = [];

    if (!mappings.length) {
      return [];
    }

    let current: TextUtils.TextRange.TextRange|null = null;

    // If the first mapping isn't at the beginning of the original source, it's
    // up to the caller to decide if it should be considered matching the
    // predicate or not. By default, it's not.
    if ((mappings[0].lineNumber !== 0 || mappings[0].columnNumber !== 0) && options?.isStartMatching) {
      current = TextUtils.TextRange.TextRange.createUnboundedFromLocation(0, 0);
      ranges.push(current);
    }

    for (const {sourceURL, lineNumber, columnNumber} of mappings) {
      const ignoreListHint = sourceURL && predicate(sourceURL);

      if (!current && ignoreListHint) {
        current = TextUtils.TextRange.TextRange.createUnboundedFromLocation(lineNumber, columnNumber);
        ranges.push(current);
        continue;
      }
      if (current && !ignoreListHint) {
        current.endLine = lineNumber;
        current.endColumn = columnNumber;
        current = null;
      }
    }

    return ranges;
  }

  /**
   * Determines whether this and the {@link other} `SourceMap` agree on content and ignore-list hint
   * with respect to the {@link sourceURL}.
   *
   * @param sourceURL the URL to test for (might not be provided by either of the sourcemaps).
   * @param other the other `SourceMap` to check.
   * @returns `true` if both this and the {@link other} `SourceMap` either both have the ignore-list
   *          hint for {@link sourceURL} or neither, and if both of them either provide the same
   *          content for the {@link sourceURL} inline or both provide no `sourcesContent` entry
   *          for it.
   */
  compatibleForURL(sourceURL: Platform.DevToolsPath.UrlString, other: SourceMap): boolean {
    return this.embeddedContentByURL(sourceURL) === other.embeddedContentByURL(sourceURL) &&
        this.hasIgnoreListHint(sourceURL) === other.hasIgnoreListHint(sourceURL);
  }

  resolveScopeChain(frame: CallFrame, scopeChain: Scope[]): ScopeChainEntry[]|null {
    this.#ensureSourceMapProcessed();
    if (this.#provenance === SourceMapProvenance.USER || !this.#scopesInfo?.hasVariablesAndBindings()) {
      return null;
    }

    return this.#scopesInfo.resolveMappedScopeChain(frame, scopeChain);
  }

  resolveMappedVariablesAtPosition(location: Location,
                                   ignoreInnerBlockScopes = false): Array<Map<string, string|null>>|null {
    this.#ensureSourceMapProcessed();
    if (this.#provenance === SourceMapProvenance.USER || !this.#scopesInfo?.hasVariablesAndBindings()) {
      return null;
    }

    const {line, column} = scriptRelativePosition(location);
    return this.#scopesInfo.resolveMappedVariablesAtPosition(line, column, ignoreInnerBlockScopes,
                                                             location.inlineFrameIndex);
  }

  findOriginalFunctionName(position: ScopesCodec.Position): string|null {
    this.#ensureSourceMapProcessed();
    return this.#scopesInfo?.findOriginalFunctionName(position) ?? null;
  }

  findOriginalFunctionScope(position: ScopesCodec.Position):
      {scope: ScopesCodec.OriginalScope, url?: Platform.DevToolsPath.UrlString}|null {
    this.#ensureSourceMapProcessed();
    return this.#scopesInfo?.findOriginalFunctionScope(position) ?? null;
  }

  /** See {@link SourceMapScopesInfo.translateRawFrame}. `null` if no scopes information is available. */
  translateRawFrame(generatedLine: number, generatedColumn: number): RawFrameTranslation|null {
    this.#ensureSourceMapProcessed();
    return this.#scopesInfo?.translateRawFrame(generatedLine, generatedColumn) ?? null;
  }

  /** See {@link SourceMapScopesInfo.inlinedFunctionRange}. `null` without encoded scopes. */
  inlinedFunctionRange(generatedLine: number, generatedColumn: number): PositionRange|null {
    return this.hasEncodedScopeInfo() ? this.#scopesInfo?.inlinedFunctionRange(generatedLine, generatedColumn) ?? null :
                                        null;
  }

  /** See {@link SourceMapScopesInfo.inlinedCalleeRanges}. Empty without encoded scopes. */
  inlinedCalleeRanges(generatedLine: number, generatedColumn: number): PositionRange[] {
    return this.hasEncodedScopeInfo() ? this.#scopesInfo?.inlinedCalleeRanges(generatedLine, generatedColumn) ?? [] :
                                        [];
  }

  /** See {@link SourceMapScopesInfo.outlinedFunctionRanges}. Empty without encoded scopes. */
  outlinedFunctionRanges(generatedLine: number, generatedColumn: number): PositionRange[] {
    return this.hasEncodedScopeInfo() ? this.#scopesInfo?.outlinedFunctionRanges(generatedLine, generatedColumn) ?? [] :
                                        [];
  }

  /** See {@link SourceMapScopesInfo.artificialFunctionRanges}. Empty without encoded scopes. */
  artificialFunctionRanges(): PositionRange[] {
    return this.hasEncodedScopeInfo() ? this.#scopesInfo?.artificialFunctionRanges() ?? [] : [];
  }
}

/** @returns 0 if both positions are equal, a negative number if a < b and a positive one if a > b */
function comparePositions(lineA: number, columnA: number, lineB: number, columnB: number): number {
  return lineA - lineB || columnA - columnB;
}

/**
 * @returns the column of {@link lineNumber} that the {@link record} maps and that best matches
 *          the {@link columnNumber}, which is the column itself if the record covers it, the
 *          first covered column if the record only starts later on that line, and the last
 *          covered one if it ends before. `null` if the record doesn't cover the line at all.
 */
function rangeMappingColumnOnLine(record: RangeMappingRecord, lineNumber: number, columnNumber: number): number|null {
  if (record.startLine > lineNumber || record.endLine < lineNumber) {
    return null;
  }
  const firstColumn = record.startLine === lineNumber ? record.startColumn : 0;
  const endColumn = record.endLine === lineNumber ? record.endColumn : UNBOUNDED;
  if (firstColumn >= endColumn) {
    return null;
  }
  if (columnNumber < firstColumn) {
    return firstColumn;
  }
  return columnNumber < endColumn ? columnNumber : endColumn - 1;
}

/**
 * @returns whichever of the two entries better matches what `sourceLineMapping` looks for:
 *          the first position at or after the {@link columnNumber}, or the last position
 *          before it if there is none.
 */
function betterSourceLineCandidate(a: SourceMapEntry, b: SourceMapEntry, columnNumber: number): SourceMapEntry {
  const aIsAtOrAfter = a.sourceColumnNumber >= columnNumber;
  const bIsAtOrAfter = b.sourceColumnNumber >= columnNumber;
  if (aIsAtOrAfter !== bIsAtOrAfter) {
    return aIsAtOrAfter ? a : b;
  }
  if (aIsAtOrAfter) {
    return a.sourceColumnNumber <= b.sourceColumnNumber ? a : b;
  }
  return a.sourceColumnNumber >= b.sourceColumnNumber ? a : b;
}

/**
 * @returns the part of the {@link textRange} that the {@link record} covers, or `null` if they
 *          don't overlap. An empty {@link textRange} is returned as is if the {@link record}
 *          covers its position.
 */
function intersectRangeMapping(record: RangeMappingRecord,
                               textRange: TextUtils.TextRange.TextRange): TextUtils.TextRange.TextRange|null {
  if (textRange.isEmpty()) {
    const covered =
        comparePositions(record.startLine, record.startColumn, textRange.startLine, textRange.startColumn) <= 0 &&
        comparePositions(textRange.startLine, textRange.startColumn, record.endLine, record.endColumn) < 0;
    return covered ? textRange : null;
  }
  const recordRange =
      new TextUtils.TextRange.TextRange(record.startLine, record.startColumn, record.endLine, record.endColumn);
  const intersection = textRange.intersection(recordRange);
  return intersection.isEmpty() ? null : intersection;
}

/** @returns a copy of the {@link entry} that is marked as a range mapping. */
function asRangeMapping(entry: SourceMapEntry): SourceMapEntry {
  return new SourceMapEntry(entry.lineNumber, entry.columnNumber, entry.sourceIndex, entry.sourceURL,
                            entry.sourceLineNumber, entry.sourceColumnNumber, entry.name, true);
}

const VLQ_BASE_SHIFT = 5;
const VLQ_BASE_MASK = (1 << 5) - 1;
const VLQ_CONTINUATION_MASK = 1 << 5;
/** The largest shift an unsigned VLQ digit may contribute at while still fitting into 32 bits. */
const VLQ_UNSIGNED_MAX_SHIFT = 30;

export class TokenIterator {
  readonly #string: string;
  #position: number;

  constructor(string: string) {
    this.#string = string;
    this.#position = 0;
  }

  next(): string {
    return this.#string.charAt(this.#position++);
  }

  /** Returns the unicode value of the next character and advances the iterator  */
  nextCharCode(): number {
    return this.#string.charCodeAt(this.#position++);
  }

  peek(): string {
    return this.#string.charAt(this.#position);
  }

  hasNext(): boolean {
    return this.#position < this.#string.length;
  }

  nextVLQ(): number {
    // Read unsigned value.
    let result = this.#decodeVLQ(false);

    // Fix the sign.
    const negative = result & 1;
    result >>= 1;
    return negative ? -result : result;
  }

  /**
   * Decodes an unsigned Base64 VLQ number, as used by the `rangeMappings` field of the
   * "range mappings" proposal. In contrast to {@link nextVLQ} the least significant bit
   * carries a value rather than a sign, so the full 32 bit range is available. Numbers
   * that don't fit into 32 bits are rejected.
   *
   * @see https://github.com/tc39/source-map/blob/main/proposals/range-mappings.md
   */
  nextUnsignedVLQ(): number {
    return this.#decodeVLQ(true);
  }

  #decodeVLQ(unsigned: boolean): number {
    let result = 0;
    let shift = 0;
    let digit: number = VLQ_CONTINUATION_MASK;
    while (digit & VLQ_CONTINUATION_MASK) {
      if (!this.hasNext()) {
        throw new Error('Unexpected end of input while decoding VLQ number!');
      }
      if (unsigned && shift > VLQ_UNSIGNED_MAX_SHIFT) {
        throw new Error('Unsigned VLQ number does not fit into 32 bits!');
      }
      const charCode = this.nextCharCode();
      digit = Common.Base64.BASE64_CODES[charCode];
      if (charCode !== 65 /* 'A' */ && digit === 0) {
        throw new Error(`Unexpected char '${String.fromCharCode(charCode)}' encountered while decoding`);
      }
      // Unsigned numbers may use the full 32 bits, where `<<` would sign extend.
      result += unsigned ? (digit & VLQ_BASE_MASK) * 2 ** shift : (digit & VLQ_BASE_MASK) << shift;
      shift += VLQ_BASE_SHIFT;
    }
    if (unsigned && result > 0xFFFFFFFF) {
      throw new Error('Unsigned VLQ number does not fit into 32 bits!');
    }
    return result;
  }

  /**
   * @returns the next VLQ number without iterating further. Or returns null if
   * the iterator is at the end or it's not a valid number.
   */
  peekVLQ(): null|number {
    const pos = this.#position;
    try {
      return this.nextVLQ();
    } catch {
      return null;
    } finally {
      this.#position = pos;  // Reset the iterator.
    }
  }
}
