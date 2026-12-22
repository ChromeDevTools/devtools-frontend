# Built-in AI: Unsupported storage partition

The current browsing context uses a storage partition that does not support on-device AI.

Ensure the page checks `availability()` and handles `'unavailable'` in contexts where on-device AI is not permitted.
