# v0.26.4 LTS readiness

Keep the release focused on reliability fixes for the v0.26 series. Defer new features and schema changes. Hold promotion for any reproducible data loss, duplicate earnings, failed upgrade, blocked core workflow or unresolved crash.

## Test the candidate

Use an isolated checkout with the lockfile and a free loopback port 3101. Stop any dev server sharing the build directory first.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm check:release
```

The command runs unit tests, the Next.js production build with lint and type checks, precache generation and Playwright. The production suite includes a first offline visit to tablet Stats. A passing run covers Chromium with simulated screen sizes. Record the commit, OS, browser versions and results for each candidate.

## Verify upgrades and recovery

Use disposable profiles and test accounts. Keep complete backup files outside the browser. Repeat the following checks from both v0.25.4 LTS and v0.26.3-beta.

- [ ] Create tasks with deadlines and attachments, a linked calendar block, a note with an image, a reward and a completed session. Export a complete backup. Record counts, focus time and gem balance.
- [ ] Upgrade on the same origin with a timer running and another tab open. Accept the update in one tab. Verify the timer continues, the other tab can still load tools, and finishing once produces one session and one credit.
- [ ] Restore the older backup into a fresh profile. Compare the counts, time, balance, task links and file contents. Check that a rejected or interrupted restore leaves the original workspace usable.
- [ ] Force a write failure, reload, then retry with storage available. Check timer recovery, note drafts and task edits. Wait for pending sessions to save before exporting or rolling back. Recovery copies stay on the device and are excluded from backups and sync.

## Exercise real devices and services

- [ ] On iOS Safari and Android Chrome, test browser and installed modes. Start a task, rotate, lock and unlock, switch apps, go offline and reopen. Verify elapsed time, reload preferences, session attribution and offline navigation.
- [ ] On a tablet in both orientations, visit all six tabs while a timer runs. Check Stats, the seven-day calendar, keyboard input, and task and note editing.
- [ ] On desktop Chrome, Firefox and Safari, run a full Pomodoro cycle, a long pause and a multitask session. Compare history, calendar time and earnings. Exercise two tabs, keyboard navigation and a service-worker update.
- [ ] With a test PocketBase instance and two devices, edit offline, reconnect in both orders and test a conflict, deletion and expired login. Verify convergence, attachment access where supported and isolation of each device's live timer.
- [ ] Disconnect the AI provider and webhook. Verify a failed request leaves drafts editable and local timer, task and note saves intact.

## Promote or roll back

Run the candidate through a full day of normal use, including sleep and wake and a date rollover. Repeat failed checks after fixes. Record remaining limitations before updating the version, changelog and README together. Keep the previous deployment available.

If a blocker appears, stop promotion, keep affected tabs open and preserve pending work. The beta cannot read the new per-session recovery keys. Resolve pending saves in the candidate before reverting the frontend. Verify recovery on a copy of the profile before replacing any user data.
