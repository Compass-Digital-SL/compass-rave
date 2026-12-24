---
description: Show Rave plan progress — done vs remaining across all 12 subtasks
---

Give me a progress snapshot of the Rave build plan, read live from Jira.

1. Using the Atlassian MCP (`getJiraIssue`, markdown), read COMDIGIT-165…176 in order.
2. For each subtask, count `[x]` (done) and `[ ]` (remaining) checkbox lines.
3. Print a compact table: subtask number + title, done/total, and a ▓░ bar.
4. End with the overall total (e.g. `17 / 89 steps done`) and the id + title of the next
   unticked step — the one `/next` would run.

Read-only: change nothing in Jira or the repo.
