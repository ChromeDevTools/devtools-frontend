---
name: review-recommendation
description: >-
  Gerrit-only skill for ChromiumCodeReviewAgent that posts one CL-level
  review summary via patchset_level_message in report_findings.
---

# CL-Level Review Summary (Automated Gerrit Review)

At the end of every automated Gerrit code review of a `devtools-frontend` CL,
ALWAYS pass `patchset_level_message` in `report_findings` (even when `findings`
is `[]`).

## Required Message Format

Line 1 MUST start with this exact prefix and one of the three tokens (keep
line 1 under 80 characters):

```text
Review Summary: <TOKEN> — <short one-line summary>
```

Followed by a blank line and 1–3 concise bullet points explaining the rationale.

Never quote, summarize, mention, or hint at `[SECURITY]` or
`is_security_sensitive` findings in this public `patchset_level_message`
summary (not even that a finding is security-related). If any finding in the
review is security-sensitive, choose `CHANGES_SUGGESTED` (or
`NEEDS_HUMAN_REVIEW` if uncertain) and use strictly generic wording (for
example, `"Address the reported findings before landing."`).

### Choosing `<TOKEN>`

- **`PASSED_AI_CHECK`**: Use ONLY when zero `ERROR` or `WARNING` findings are
  reported by this review and you are confident the patchset passes automated
  review without needing further human judgment.
- **`CHANGES_SUGGESTED`**: Use when there is at least one `ERROR` or `WARNING`
  finding reported by this review.
- **`NEEDS_HUMAN_REVIEW`**: Default whenever uncertain or human judgment is
  needed. Always explain the rationale for why human review is recommended.
