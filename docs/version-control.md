# Version-Control and Push Cadence

SimplyLucy is backed up to the **private** repository `https://github.com/agiltax-cloud/SimplyLucy`. Repository visibility must remain private unless the Engineer explicitly approves a publication review.

## Cadence

Push early and after every verified milestone:

- bootstrap or configuration milestone completed;
- task state or operational documentation materially updated;
- security-sensitive change verified and sanitized;
- before switching machines or ending a work session;
- at least every 30 minutes when reviewed commits are waiting locally.

## Safety gate

Before each commit:

1. Review `git status` and the staged diff.
2. Confirm runtime state, logs, binaries, cloned repositories, and credentials remain ignored.
3. Run `git diff --cached --check`.
4. Scan staged content for private keys, access tokens, OAuth secrets, sessions, and passwords.
5. Commit a coherent milestone and push it immediately.

## Scheduled push

The `SimplyLucy-GitPush` Windows scheduled task runs every 30 minutes. A per-user Startup shortcut invokes the same script at sign-in. Both run `scripts/push-reviewed-commits.ps1`.

The scheduled task intentionally:

- pushes only commits that were already reviewed and committed;
- never runs `git add`;
- never creates commits;
- never resolves merges or rebases automatically;
- writes its local result log under ignored `logs/`.

Install or refresh the task with:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-git-push-schedule.ps1
```
