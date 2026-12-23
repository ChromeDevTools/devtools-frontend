# Built-in AI: Disabled by enterprise policy

Built-in AI is disabled by an enterprise policy on this browser (for example, `GenAILocalFoundationalModelSettings` or `BuiltInAIAPIsEnabled`).

Check `chrome://policy` to inspect the active policies, and ensure the page gracefully handles `'unavailable'` from `availability()`.
