# Rave build workflow

The plan lives in Jira (**COMDIGIT-162**, subtasks COMDIGIT-165…176). Progress is tracked
by the `[ ]` / `[x]` checkboxes in those subtasks, driven by the `/next`, `/done` and
`/plan-status` Claude Code commands in `.claude/commands/`.

## Branches

| Branch | Role |
|--------|------|
| `develop` | Integration branch and repo default. All step work merges here. You work here. |
| `main` | Protected release line. Pristine until the project ends. |
| `step/<id>-<slug>` | One short-lived branch per plan step, e.g. `step/3.2.4-retry-after`. |

`main` is protected: no direct pushes, no force-push, no deletion; changes reach it only
through a pull request.

## Loop for one step

```bash
# on develop, up to date
git checkout develop && git pull

# 1. get the step
/next                      # reads Jira, runs the next unticked step's prompt; you review

# 2. put it on its own branch
git checkout -b step/<id>-<slug>
git add -A && git commit -m "<id> <short title>"
git push -u origin step/<id>-<slug>
gh pr create --base develop --fill

# 3. merge the PR into develop, then:
/done                      # ticks the step in Jira, logs to PROGRESS.md, shows the next step
```

Then `/clear` and start the next step.

## Shipping (end of project)

When every step you want is merged into `develop` and the app is in good shape:

```bash
gh pr create --base main --head develop --title "Release: Rave build" --fill
```

Review the full diff, then merge. That single PR is the only thing that ever touches `main`.
