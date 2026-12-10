// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Handlers from '../handlers/handlers.js';
import type * as Types from '../types/types.js';

import * as ScriptDuplication from './ScriptDuplication.js';

export interface TreemapNode {
  /** Could be a url, a path component from a source map, or an arbitrary string. */
  name: string;
  resourceBytes: number;
  /** Transfer size of the script. Only set for top-level script nodes. */
  encodedBytes?: number;
  /** Unused bytes from JS coverage, when available. */
  unusedBytes?: number;
  /** If present, this module is a duplicate. String is normalized source path. See ScriptDuplication.normalizeSource */
  duplicatedNormalizedModuleName?: string;
  children?: TreemapNode[];
}

export type TreemapData = TreemapNode[];
export type SourceData = Omit<TreemapNode, 'name'|'children'>;

export interface ScriptUnusedData {
  /** Total unused bytes for the script (used when there is no source map). */
  unusedBytes?: number;
  /** Total bytes for the script (fallback when script.content is unavailable and there is no source map). */
  totalBytes?: number;
  /** Unused bytes per source URL (and optionally '(unmapped)'). */
  sourcesUnusedBytes?: Record<string, number>;
}

export interface CreateTreemapDataOptions {
  /** Optional per-script JS coverage / unused bytes data, keyed by Script object. */
  unusedDataByScript?: Map<Handlers.ModelHandlers.Scripts.Script, ScriptUnusedData>;
  /** Optional network requests list for looking up Document requests for inline scripts' encodedBytes. */
  networkRequests?: readonly Types.Events.SyntheticNetworkRequest[];
}

/**
 * Returns a tree data structure where leaf nodes are sources (ie. real files from
 * source tree) from a source map, and non-leaf nodes are directories. Leaf nodes
 * have data for bytes, coverage, etc., when available, and non-leaf nodes have the
 * same data as the sum of all descendant leaf nodes.
 */
export function makeScriptNode(src: string, sourceRoot: string, sourcesData: Record<string, SourceData>): TreemapNode {
  function newNode(name: string): TreemapNode {
    return {
      name,
      resourceBytes: 0,
    };
  }

  const sourceRootNode = newNode(sourceRoot);

  /**
   * Given a slash-delimited path, traverse the Node structure and increment
   * the data provided for each node in the chain. Creates nodes as needed.
   * Ex: path/to/file.js will find or create "path" on `node`, increment the data fields,
   *     and continue with "to", and so on.
   */
  function addAllNodesInSourcePath(source: string, data: SourceData): void {
    let node = sourceRootNode;

    // Apply the data to the sourceRootNode.
    sourceRootNode.resourceBytes += data.resourceBytes;
    if (data.unusedBytes !== undefined) {
      sourceRootNode.unusedBytes = (sourceRootNode.unusedBytes ?? 0) + data.unusedBytes;
    }

    // Strip off the shared root.
    const sourcePathSegments = source.replace(sourceRoot, '').split(/\/+/);
    sourcePathSegments.forEach((sourcePathSegment, i) => {
      if (sourcePathSegment.length === 0) {
        return;
      }

      const isLeaf = i === sourcePathSegments.length - 1;

      let child = node.children?.find(child => child.name === sourcePathSegment);
      if (!child) {
        child = newNode(sourcePathSegment);
        node.children = node.children || [];
        node.children.push(child);
      }
      node = child;

      // Now that we've found or created the next node in the path, apply the data.
      node.resourceBytes += data.resourceBytes;
      if (data.unusedBytes !== undefined) {
        node.unusedBytes = (node.unusedBytes ?? 0) + data.unusedBytes;
      }

      // Only leaf nodes might have duplication data.
      if (isLeaf && data.duplicatedNormalizedModuleName !== undefined) {
        node.duplicatedNormalizedModuleName = data.duplicatedNormalizedModuleName;
      }
    });
  }

  // For every source file, apply the data to all components
  // of the source path, creating nodes as necessary.
  for (const [source, data] of Object.entries(sourcesData)) {
    addAllNodesInSourcePath(source, data);
  }

  /**
   * Collapse nodes that have only one child.
   */
  function collapseAll(node: TreemapNode): void {
    while (node.children?.length === 1) {
      const child = node.children[0];
      node.name += '/' + child.name;
      if (child.duplicatedNormalizedModuleName) {
        node.duplicatedNormalizedModuleName = child.duplicatedNormalizedModuleName;
      }
      node.children = child.children;
    }

    if (node.children) {
      for (const child of node.children) {
        collapseAll(child);
      }
    }
  }
  collapseAll(sourceRootNode);

  // If sourceRootNode.name is falsy (no defined sourceRoot + no collapsed common prefix),
  // collapse the sourceRootNode children into the scriptNode.
  // Otherwise, we add another node.
  if (!sourceRootNode.name) {
    return {
      ...sourceRootNode,
      name: src,
      children: sourceRootNode.children,
    };
  }

  // Script node should be just the script src.
  const scriptNode = {...sourceRootNode};
  scriptNode.name = src;
  scriptNode.children = [sourceRootNode];
  return scriptNode;
}

function getNetworkRequestSizes(request: Types.Events.SyntheticNetworkRequest):
    {resourceSize: number, transferSize: number, headersTransferSize: number} {
  const resourceSize = request.args.data.decodedBodyLength;
  const transferSize = request.args.data.encodedDataLength;
  const headersTransferSize = request.args.data.responseHeadersTransferSize ?? 0;
  return {resourceSize, transferSize, headersTransferSize};
}

/**
 * Returns an array of nodes, where the first level of nodes represents every script.
 *
 * Every external script has a node.
 * All inline scripts are combined into a single node.
 * If a script has a source map, that node will be created by makeScriptNode.
 *
 * Example return result:
 *  - index.html (inline scripts)
 *  - main.js
 *  - - webpack://
 *  - - - react.js
 *  - - - app.js
 *  - i-have-no-map.js
 */
export function createTreemapData(scripts: Handlers.ModelHandlers.Scripts.ScriptsData,
                                  duplication: ScriptDuplication.ScriptDuplication,
                                  options?: CreateTreemapDataOptions): TreemapData {
  const nodes: TreemapNode[] = [];
  const htmlNodesByFrameId = new Map<string, TreemapNode>();
  const seenRequests = new Set<Types.Events.SyntheticNetworkRequest>();

  for (const script of scripts.scripts) {
    if (!script.url) {
      continue;
    }

    if (!script.inline && script.request) {
      if (seenRequests.has(script.request)) {
        continue;
      }
      seenRequests.add(script.request);
    }

    const name = script.url;
    const sizes = Handlers.ModelHandlers.Scripts.getScriptGeneratedSizes(script);
    const unusedData = options?.unusedDataByScript?.get(script);

    let node: TreemapNode;
    if (script.sourceMap && sizes && !('errorMessage' in sizes)) {
      // Create nodes for each module in a bundle.

      const sourcesData: Record<string, SourceData> = {};
      for (const [source, resourceBytes] of Object.entries(sizes.files)) {
        const sourceData: SourceData = {
          resourceBytes,
        };

        if (unusedData?.sourcesUnusedBytes?.[source] !== undefined) {
          sourceData.unusedBytes = unusedData.sourcesUnusedBytes[source];
        }

        const key = ScriptDuplication.normalizeSource(source);
        if (duplication.has(key)) {
          sourceData.duplicatedNormalizedModuleName = key;
        }

        sourcesData[source] = sourceData;
      }

      if (sizes.unmappedBytes) {
        const sourceData: SourceData = {
          resourceBytes: sizes.unmappedBytes,
        };
        if (unusedData?.sourcesUnusedBytes?.['(unmapped)'] !== undefined) {
          sourceData.unusedBytes = unusedData.sourcesUnusedBytes['(unmapped)'];
        }
        sourcesData['(unmapped)'] = sourceData;
      }

      node = makeScriptNode(script.url, script.sourceMap.sourceRoot?.() ?? '', sourcesData);
    } else {
      // No valid source map for this script, so we can only produce a single node.
      node = {
        name,
        resourceBytes: unusedData?.totalBytes ?? script.content?.length ?? 0,
      };
      if (unusedData?.unusedBytes !== undefined) {
        node.unusedBytes = unusedData.unusedBytes;
      }
    }

    // If this is an inline script, place the node inside a top-level (aka depth-one)
    // node. Also separate each iframe / the main page's inline scripts into their
    // own top-level nodes.
    if (script.inline) {
      let htmlNode = htmlNodesByFrameId.get(script.frame);
      if (!htmlNode) {
        htmlNode = {
          name,
          resourceBytes: 0,
          children: [],
        };
        htmlNodesByFrameId.set(script.frame, htmlNode);
        nodes.push(htmlNode);
      }
      htmlNode.resourceBytes += node.resourceBytes;
      if (node.unusedBytes !== undefined) {
        htmlNode.unusedBytes = (htmlNode.unusedBytes ?? 0) + node.unusedBytes;
      }
      node.name = script.content ? '(inline) ' + script.content.trimStart().substring(0, 15) + '…' : '(inline)';
      htmlNode.children?.push(node);
    } else {
      // Non-inline scripts each have their own top-level node.
      nodes.push(node);

      if (script.request) {
        const {transferSize, headersTransferSize} = getNetworkRequestSizes(script.request);
        const bodyTransferSize = Math.max(0, transferSize - headersTransferSize);
        node.encodedBytes = bodyTransferSize;
      } else {
        node.encodedBytes = node.resourceBytes;
      }
    }
  }

  // For the HTML nodes, set encodedBytes to be the size of all the inline
  // scripts multiplied by the average compression ratio of the HTML document.
  for (const [frameId, node] of htmlNodesByFrameId) {
    const documentRequest =
        options?.networkRequests?.find(r => r.args.data.resourceType === 'Document' && r.args.data.frame === frameId) ??
        scripts.scripts
            .find(s => s.request?.args.data.resourceType === 'Document' && s.request?.args.data.frame === frameId)
            ?.request;
    if (documentRequest) {
      const {resourceSize, transferSize, headersTransferSize} = getNetworkRequestSizes(documentRequest);
      if (resourceSize > 0) {
        const inlineScriptsPct = node.resourceBytes / resourceSize;
        const bodyTransferSize = Math.max(0, transferSize - headersTransferSize);
        node.encodedBytes = Math.floor(bodyTransferSize * inlineScriptsPct);
      } else {
        node.encodedBytes = node.resourceBytes;
      }
    } else {
      node.encodedBytes = node.resourceBytes;
    }
  }

  return nodes;
}
