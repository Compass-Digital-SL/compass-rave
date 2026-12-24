---
description: Tick the step just finished in Jira, log it, and show the next step
---

Mark the step we just finished as done **in Jira** (the plan's source of truth) and advance.

## What to do
1. Identify the step just completed — the one `/next` ran, by its id (e.g. `1.2.1`).
   If you are not certain which id, ask me before changing anything.
2. Find its subtask (COMDIGIT-165…176). Read that subtask with `getJiraIssue` using
   `responseContentFormat: "html"` (lossless — avoids reformatting the prompts).
3. In the description, change **only that step's** checkbox from unticked to ticked
   (the `[ ]` marker on the `**<id> …**` line becomes `[x]`). Change nothing else —
   leave every other step, prompt and code block byte-for-byte as it was.
4. Save with `editJiraIssue` using `contentFormat: "html"` and the edited body.
5. Add one dated line to `PROGRESS.md` in the repo:
   `YYYY-MM-DD  <id> <title> — done` (today's date).
6. Re-scan the subtasks in order 01→12 and print the **next** unticked step's id and title,
   so I know what `/next` will run next. If none remain, say the plan is complete.

## Rules
- Tick exactly one step. Never bulk-tick.
- Do not commit, push or deploy — I review and commit.
- If the Atlassian MCP is not connected, tell me; do not silently track progress only in
  the local file, or Jira and the repo will drift apart.
