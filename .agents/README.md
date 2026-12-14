# .agents

This directory contains workspace-specific agent expertise, skills, and code
review rules.

## Skills

Workspace skills are located in `.agents/skills/`. These represent on-demand
expertise that the AI agent can activate to complete specialized tasks.

To use a skill, the agent will autonomously identify it based on its
description and pull in the instructions using the `activate_skill` tool.

## Rules

Code review rules live in `.agents/rules/` and are registered in the root
`DIR_METADATA` under `agentic_review`. Automated code review evaluates these
rules on every matching CL.

## Review

Gerrit-only skills for automated code review live in `.agents/review/` so they
are not loaded into local developer agent sessions (see
[`.agents/review/README.md`](review/README.md)).

## Where does a rule belong?

Use one home per rule so guidance does not get duplicated or go stale:

| Scope | Where it lives | Who reads it |
| :--- | :--- | :--- |
| Applies across 2+ directories (review check) | `.agents/rules/<group>/` + root `DIR_METADATA` | Automated review subagents on every matching CL |
| Applies across 2+ directories (authoring workflow) | `.agents/skills/<name>/SKILL.md` | Authoring agents and generalist review agent |
| Specific to 1 directory (overview, entrypoints, 2–4 local gotchas) | `front_end/<layer>/<dir>/README.md` | Humans, authoring agents (via `AGENTS.md`), and review agents (via `code-review` `read_file`) |
| 1 directory, and a specific gotcha keeps slipping past automated review | Narrow rule file wired in `<dir>/DIR_METADATA` with `content_patterns` | Automated review subagents when matching `+` lines appear |

Ask: "would this rule be true for every panel, model, or `-meta.ts` file?"
If yes, put it in `.agents/rules/` (or an existing skill), not in a module
`README.md`.

Do not create per-directory skills in `.agents/skills/`. Every skill's
description is loaded into authoring agents' prompts, so 70+ module skills
would bloat every session.

## Contributing

Contributions to existing skills, rules, or module `README.md` contracts are
encouraged via CLs. When adding a new `.agents/rules/` file, register it in
`DIR_METADATA`.
