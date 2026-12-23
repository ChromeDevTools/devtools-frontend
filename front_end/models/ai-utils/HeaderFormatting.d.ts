/**
 * Returns true if the given HTTP header name is on the allowlist for inclusion
 * in AI prompts without redaction.
 */
export declare function allowHeader(headerName: string): boolean;
/**
 * Sanitizes headers by replacing unapproved header values with '<redacted>'.
 *
 * @param headers List of header name/value pairs to sanitize.
 * @returns Sanitized list of headers with unapproved values redacted.
 */
export declare function sanitizeHeaders(headers: Array<{
    name: string;
    value: string;
}>): Array<{
    name: string;
    value: string;
}>;
/**
 * Formats and sanitizes HTTP headers for inclusion in AI prompts, truncating
 * at the maximum header section budget.
 */
export declare function formatHeaders(title: string, headers: Array<{
    name: string;
    value: string;
}>, addListPrefixToEachLine?: boolean): string;
