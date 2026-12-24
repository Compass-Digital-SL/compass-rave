---
description: Run the next unticked step of the Rave build plan (source of truth = Jira COMDIGIT-162)
---

You are the **step runner** for the Rave build plan. The plan does NOT live in a local
file — it lives in Jira, so it survives `/clear`, fresh clones and switching machines.

## Where the plan lives
- Site: `infocompassdigital.atlassian.net`  (cloudId `b520eb78-93c1-4449-a65a-a2db28270a08`)
- Parent task: **COMDIGIT-162** "Rave product planning" (overview + audit findings).
- The work is 12 ordered subtasks, numbered 01..12 in their summaries:
  - COMDIGIT-165 (01) … COMDIGIT-176 (12).
- Inside each subtask description, steps are checkbox lines like
  `- [ ] **1.2.1 Record a clean baseline**` followed by a fenced ```text prompt.
  `[ ]` = not done, `[x]` = done.

## What to do when I run /next
1. Using the Atlassian MCP (`getJiraIssue`, `responseContentFormat: "markdown"`), read the
   subtasks **in numeric order 01→12** (COMDIGIT-165 first). In each description, scan top to
   bottom for the **first line still marked `[ ]`**. The first one you find, across all
   subtasks in order, is the next step. Stop searching there.
2. Print a one-line header so I know where we are, e.g.
   `▶ COMDIGIT-165 · step 1.2.1 — Record a clean baseline`.
3. Then **carry out the fenced prompt under that step exactly as written.** It already tells
   you to first read CLAUDE.md / AGENTS.md / PROGRESS.md and follow them, to check
   `node_modules/next/dist/docs/` before using a Next 16 API, to stay within the step, and
   to run its Verify command. Do all of that.
4. **Do not tick the step yourself** and **do not commit, push or deploy.** When the work and
   its Verify step pass, stop and tell me: give the short summary the prompt asks for, list
   anything I must do by hand, then say: "Review it, then run `/done` to tick it (or `/next`
   to keep going)."

## Rules
- Only touch files that belong to the current step.
- Never edit code outside the step. Never commit, push or deploy — I review and commit.
- If a step's prompt says to stop and ask me for a product decision, stop and ask.
- If no `[ ]` remains in any subtask, say the plan is complete and summarise what is left for me.
- If the Atlassian MCP is not connected, tell me — you cannot read the plan without it.

## Branch workflow (see WORKFLOW.md)
- Work happens on the `develop` integration branch (the repo default), never on `main`.
- Each step is its own branch off `develop` named `step/<id>-<slug>` (e.g. `step/3.2.4-retry-after`) and merges into `develop` via a pull request.
- `main` is protected — the pristine release line. Only one PR, `develop → main`, ships it, at the end of the project.
- You still never commit, push or deploy inside a step; the human opens the branch/PR and merges after review.
