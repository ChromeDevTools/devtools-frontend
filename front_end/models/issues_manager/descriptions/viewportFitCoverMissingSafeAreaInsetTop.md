# A page using viewport-fit=cover does not consume env(safe-area-inset-top)

This document declares `<meta name="viewport" content="viewport-fit=cover">` and the system applied a non-zero top safe-area inset (for example a display cutout or status bar). No CSS in the document reads `env(safe-area-inset-top)`, and an element in the top inset band (for example a `position: fixed` header) is likely to be drawn underneath the system UI.

Add `padding-top: env(safe-area-inset-top)` (or `margin-top` / `top`) to the element that should sit below the system UI, or remove `viewport-fit=cover` from `<meta name="viewport">` if drawing behind the system UI was unintentional.
