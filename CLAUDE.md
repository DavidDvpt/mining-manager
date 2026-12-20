<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

# Project rules, skills and agents

Project-specific rules live in `.agents/`, not in this file. Keep this file short and put new content in the right place:

- Rules: `.agents/rules/*.md`. Read the rules that apply to the task before editing code. Current rules:
  @.agents/rules/openspec.md
  @.agents/rules/react-components.md
  @.agents/rules/repo-structure.md
  @.agents/rules/api-codegen.md
- Skills: `.agents/skills/<skill-name>/SKILL.md`, with any supporting `references/` or `scripts/` in the same folder.
- Repository rules that apply to every agent are in `AGENTS.md`, which points to `.agents/rules`.

When asked to add or change a rule, skill or agent behaviour, edit the matching file under `.agents/` and add an `@` import here only if the rule must always be loaded. Do not duplicate content between this file and `.agents/`.
