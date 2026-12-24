// ../../front_end/core/text_utils/markdown/MarkdownUtils.ts
import * as Marked from "../../../third_party/marked/marked.js";
var VALID_PLACEHOLDER_MATCH_PATTERN = /\{(PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*)\}/g;
var VALID_PLACEHOLDER_NAME_PATTERN = /^PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*$/;
var placeholderExtension = {
  name: "placeholder",
  level: "inline",
  start(src) {
    return src.match(/\{PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*\}/)?.index;
  },
  tokenizer(src) {
    const match = /^\{(PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*)\}/.exec(src);
    if (match) {
      return {
        type: "placeholder",
        raw: match[0],
        key: match[1]
      };
    }
    return void 0;
  }
};
function validateSubstitutions(rawMarkdown, substitutions) {
  if (!substitutions) {
    return;
  }
  const unusedPlaceholders = new Set(substitutions.keys());
  for (const key of unusedPlaceholders) {
    if (!VALID_PLACEHOLDER_NAME_PATTERN.test(key)) {
      throw new Error(`Invalid placeholder '${key}' provided in the substitutions map.`);
    }
  }
  for (const [, placeholder] of rawMarkdown.matchAll(VALID_PLACEHOLDER_MATCH_PATTERN)) {
    if (!substitutions.has(placeholder)) {
      throw new Error(`No replacement provided for placeholder '${placeholder}'.`);
    }
    unusedPlaceholders.delete(placeholder);
  }
  if (unusedPlaceholders.size > 0) {
    throw new Error(`Unused replacements provided: ${[...unusedPlaceholders]}`);
  }
}
function tokenizeWithPlaceholders(markdown, substitutions) {
  const rawMarkdown = typeof markdown === "string" ? markdown : markdown.map((token) => token.raw).join("");
  validateSubstitutions(rawMarkdown, substitutions);
  if (typeof markdown !== "string" && !rawMarkdown.includes("{PLACEHOLDER_")) {
    return markdown;
  }
  const markedInstance = new Marked.Marked.Marked({
    extensions: [placeholderExtension]
  });
  return markedInstance.lexer(rawMarkdown);
}
var FENCE_PATTERN = /^([ \t]*)(`{3,}(?=[^`]*$)|~{3,})([^\r]*)(\r?)$/;
function measureIndentWidth(whitespace) {
  let width = 0;
  for (const ch of whitespace) {
    width += ch === "	" ? 4 - width % 4 : 1;
  }
  return width;
}
function hasEvenValidClosingFencesAhead(lines, startIndex, openFence) {
  let validClosingCount = 0;
  for (let i = startIndex; i < lines.length; i++) {
    const match = FENCE_PATTERN.exec(lines[i]);
    if (!match) {
      continue;
    }
    const [, indent, fence, info] = match;
    if (fence[0] !== openFence.char || fence.length < openFence.len || measureIndentWidth(indent) > openFence.maxValidIndent) {
      continue;
    }
    if (/[^ \t]/.test(info)) {
      break;
    }
    validClosingCount += 1;
  }
  return validClosingCount % 2 === 0;
}
function normalizeOverIndentedClosingFences(markdown) {
  if (!markdown.includes("```") && !markdown.includes("~~~")) {
    return markdown;
  }
  const lines = markdown.split("\n");
  let changed = false;
  let openFence = null;
  for (let i = 0; i < lines.length; i++) {
    const match = FENCE_PATTERN.exec(lines[i]);
    if (!match) {
      continue;
    }
    const [, indent, fence, info, cr] = match;
    if (!openFence) {
      openFence = {
        char: fence[0] === "`" ? "`" : "~",
        len: fence.length,
        indent,
        maxValidIndent: Math.max(3, measureIndentWidth(indent))
      };
      continue;
    }
    if (/[^ \t]/.test(info) || fence[0] !== openFence.char || fence.length < openFence.len) {
      continue;
    }
    if (measureIndentWidth(indent) <= openFence.maxValidIndent) {
      openFence = null;
    } else if (!openFence.hasValidCloseAhead) {
      if (hasEvenValidClosingFencesAhead(lines, i + 1, openFence)) {
        lines[i] = `${openFence.indent}${fence}${cr}`;
        changed = true;
        openFence = null;
      } else {
        openFence.hasValidCloseAhead = true;
      }
    }
  }
  return changed ? lines.join("\n") : markdown;
}
export {
  VALID_PLACEHOLDER_MATCH_PATTERN,
  normalizeOverIndentedClosingFences,
  tokenizeWithPlaceholders,
  validateSubstitutions
};
//# sourceMappingURL=markdown.js.map
