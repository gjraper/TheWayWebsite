# 0005 — Claude-native agent factory replaces the Antigravity Kit

- **Status:** Accepted
- **Date:** 2026-12

## Context

The repo contained the "Antigravity Kit" (`.agent/`): a generic, Gemini-oriented set of about 20
agents (game development, mobile, Next.js and others) unrelated to a three-page church website.
It did not know this project's structure, design language or content rules, and its agents were
not in Claude Code's format. Greg wants one agent he can talk to for all future changes, which
understands the repo and delegates to specialists — with agents, context and docs produced
through a repeatable "agent factory".

## Decision

- Remove `.agent/` on `feature/vue-redesign`.
- Use Claude Code's native mechanisms: `CLAUDE.md`, subagents in `.claude/agents/*.md`, slash
  commands in `.claude/commands/*.md`.
- Make the **orchestrator the main thread**, because Claude Code subagents cannot spawn
  subagents: `CLAUDE.md` instructs every session to act as orchestrator, and
  `.claude/agents/orchestrator.md` holds the full manual (also usable via
  `claude --agent orchestrator`).
- A small roster of project-specific specialists (content-editor, frontend-engineer,
  design-steward, asset-optimizer, qa-verifier, release-manager) with single file ownership and a
  common hand-off contract, plus an `agent-factory` meta-agent that creates and registers new
  agents when recurring needs appear. Registry: [AGENTS.md](../AGENTS.md).

## Consequences

- Agents are tailored: real paths, commands, budgets and the Book design vocabulary.
- Fewer, sharper agents → reliable auto-delegation from specific descriptions.
- Tooling is tied to Claude Code; another assistant would need its own adapter (the docs in
  `docs/` remain tool-agnostic).
- Agent prompts must be kept in step with the code; `agent-factory` owns that upkeep.
