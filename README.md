# BIT Focus

Your local-first workspace for focused work, planning, and personal productivity.

[Use BIT Focus](https://focus.uziraze.com) | [View changelog](https://focus.uziraze.com/changelog) | [Report an issue](https://github.com/BrazeDaGreat/bit-focus/issues)

BIT Focus combines a focus timer, time tracking, project planning, calendar timeblocking, rich text notes, gem rewards, ambient sound, and optional AI in one day-to-day workspace. Core features work without an account, and app data stays in your browser unless you explicitly connect an account or use an integration.

> **Current version `v0.26.4` · LTS.** This update improves focus session recovery, reward saving, and offline reliability. Export a `.bitf.json` backup regularly, especially before upgrading a self-hosted instance. See the [LTS readiness checklist](./docs/release-0.26.4.md) for outstanding upgrade, device, and sync validation.

## Use BIT Focus

The easiest way to get started is the hosted app:

**[Open focus.uziraze.com](https://focus.uziraze.com)**

No installation or account is required. Complete onboarding, choose your tags and theme, then start a focus session. Accounts are optional and are only needed for cross-device sync and short share links.

BIT Focus is designed around a practical daily loop:

1. Plan work with projects, tasks, deadlines, estimates, and calendar timeblocks.
2. Start a standard or Pomodoro focus session from any page or planned block.
3. Compare planned time with completed sessions, track weekly tag goals, and review trends.
4. Earn gems from focus sessions and redeem self-defined rewards.
5. Export a local backup or opt into account sync when you need another device.

## Features

### Focus and time tracking

- Standard count-up and configurable Pomodoro timers (including typed durations in Settings and on the Focus page)
- Global mini timer, document-title timer, Picture-in-Picture timer across routes, and a landscape OLED timer for phones with double-tap quick controls, brightness, ink colour, clock size, and label toggles
- Session goals, configurable breaks, and optional timer recovery after reload
- Active-time accounting, atomic session saves, and retry/reload recovery for failed saves
- Manual session entry and undo support for session edits, deletions, re-tagging, and manual entries
- Searchable focus table with filtering, sorting, pagination, bulk editing, deletion, and CSV export
- Focus charts, tag breakdowns, weekly per-tag goals, yearly heatmap, Home's "Week in review", and streak tracking
- Separate sound presets for focus end and break end with volume and gentle fade-in, plus optional Discord webhook updates and quick messages

### Planning and project work

- Project rail on desktop and swipeable project filter chips with a floating quick-add composer on phones, with searchable project icons
- Tasks and subtasks with tags, primary focus tag, deadlines, priorities, estimates, manual logged time, starring, and repeating schedules
- Quick add that recognizes dates, times, time ranges, tags, projects, priorities, estimates, and repeat rules, with a preview you can correct
- Task search (title, notes, tag) and combined tag, priority, and overdue filters, plus deadline runway and tasks grouped by due date with completed tasks and Trash folded away
- Rich task notes with save status, retry controls, local draft recovery, pasted images, and local file attachments up to 25 MB each
- Task restoration and project archiving
- Task-linked standard/Pomodoro sessions, estimated versus actual (tracked + logged) time, and task results in Home's weekly review
- Calendar views for planned timeblocks, task deadlines, and actual focus sessions, with persisted view and zoom preferences and switchable block styles
- Drag-to-create, move, resize, edit, right-click context menu, repeating timeblocks, reusable day templates, "Running late?" day shifting, Home's "Now" block card/day strip, and multiple linked calendar blocks per task
- Automatic migration of older issues and todo records, retaining milestone budgets/payment states and older backups

### Focus environment

- Ambience mixer with 56 loopable sounds, search, selected sounds first, soft fades and per-sound volume controls. The [38 bundled CC0 tracks](./public/ambience/credits.md) load on demand.
- Global pause and resume for the ambience mix
- Embedded YouTube player on the Focus page
- Floating notepad with quick jot (`J`), jot-to-task conversion, and global keyboard shortcuts (`Ctrl + K` / `⌘ + K` for the command palette, `?` for shortcuts)
- 17 light, dark, true-black AMOLED, and soft light/dark paired color schemes (plus System)
- Feature toggles in Settings for hiding tools you do not use

### Notes, rewards, and personal workspace

- Nested note pages with full-content search, project-style icons, `[[` page linking and backlinks, templates (`/template`), hover page outline, device-local page history (up to 50 versions per page), move controls, Trash, and restoration
- Read-only sharing for Notes pages via short links (signed in) or embedded URL links (signed out), with PDF and Markdown export
- Rich text editing with slash commands, tables, code, equations, callouts, columns, and images
- Note autosave, local recovery drafts, and PDF export
- Customizable gem rewards system with per-tag earn rates, gem ledger and undo, custom categories, savings goals, redemption limits, rising weekly prices, bundles, loans, discounts, debt limits, reward analytics, and optional Discord reward webhooks
- Source-aware AI chat with `@` mentions for projects, tasks, and notes, clickable source links, saving answers to Notes, conversation branching, searchable chat history, Markdown export, AI weekly summaries, and configurable OpenAI-compatible or local endpoints (Groq, OpenAI, OpenRouter, Google Gemini, Ollama, or custom)
- Command palette (`Ctrl + K` / `⌘ + K`) for timer controls, navigation, tasks, focus history search, note content search, rewards actions, tags, themes, and backups
- Complete manual `.bitf.json` backups with restore preview, plus browser storage usage/protection insights and last complete backup tracking in Settings → Data
- Optional accounts with periodic session refresh, two-way sync, conflict resolution, and manual upload/download controls

## Backups and recovery

Export a backup from Settings → Data, the data menu, or the command palette. Manual exports include note images and task attachments. Restoring first validates the file and shows its contents and file coverage; saved data is replaced only after you confirm.

Automatic backups download every 24 hours while the app is open, when enabled. They omit note images and task attachments to stay small, and their filenames include `without-files`. Make a manual export before moving devices or upgrading a self-hosted instance.

Older `.bitf.json` backups remain supported. If a backup omits files, restoring keeps existing note images and keeps local task attachments only for tasks present in the restored data. A backup without files cannot recover files on an empty device. Task attachments stay on the device and do not sync; note images participate in account sync.

Account session tokens, device recovery drafts, and device-local page history (`note_versions`) are excluded from backups. Backups can contain saved API keys and webhook URLs, so store them privately.

Finished focus sessions are saved before completion messages and gems are issued. Failed saves offer Retry and are recovered on reload when browser storage is available. Switching timer modes finishes the current focus session if it meets the one-minute minimum, then starts the selected mode from zero. Pauses and breaks do not earn focus time.

Task notes keep unsaved drafts on this device and show save status. If saving fails, retry from the editor. Reload recovery needs working local storage; when storage is blocked or full, keep the editor or timer tab open and follow its recovery message.

## Privacy and data ownership

BIT Focus is local-first:

- Focus sessions, projects, notes, rewards, settings, and other workspace data are stored in IndexedDB and local storage.
- You can use the core app while signed out.
- AI API keys are supplied by you and stored locally in your browser.
- Data only leaves your browser when you choose a networked feature such as AI chat, a Discord webhook, account authentication, cloud sync, or creating a short note share link.
- Exported `.bitf.json` backups exclude account session tokens.

Browser storage can be cleared by browser settings, privacy tools, or site-data cleanup. Keep backups if the data matters to you.

## Run locally

### Requirements

- Node.js 18 or newer
- [pnpm](https://pnpm.io/installation)

### Setup

```bash
git clone https://github.com/BrazeDaGreat/bit-focus.git
cd bit-focus
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

Useful commands:

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Turbopack development server |
| `pnpm build` | Create a production build and generate service-worker precache |
| `pnpm start` | Serve the production build |
| `pnpm test` | Run unit and regression tests in `tests/` |
| `pnpm test:e2e` | Browser workflow regressions (app server on port 3001) |
| `pnpm check:release` | Run unit tests, build with lint and type checks, then run Chromium workflows and offline checks against that build on port 3101 |
| `pnpm exec tsc --noEmit` | Check TypeScript types |
| `pnpm lint` | Run the configured Next.js lint command |

No environment variables are required for local-only use. The AI providers use API keys entered in the app.

### Optional account and sync backend

Accounts, cross-device sync, and short read-only note share links use PocketBase. The app defaults to the public BIT Focus backend. To point a self-hosted frontend at your own compatible PocketBase instance, set:

```bash
NEXT_PUBLIC_POCKETBASE_URL=https://your-pocketbase.example.com
```

A custom backend must provide the authentication providers, the owner-scoped sync collection, and the `focus_shares` collection (schema in `pocketbase/focus_shares.json`) expected by the app. Without that backend, local features (including embedded `/share#...` note links) still work; account, sync, and short share links will not.

## Self-hosting

BIT Focus is a standard Next.js application and can be hosted anywhere that supports Next.js 15. For a basic Node.js deployment:

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Use HTTPS in production so browser storage, authentication, clipboard access, notifications, and Picture-in-Picture behavior work reliably. If you do not want to maintain a deployment, use the hosted version at [focus.uziraze.com](https://focus.uziraze.com).

## Contributing

Contributions are welcome. Bug reports, documentation fixes, accessibility improvements, focused UI refinements, and well-scoped feature proposals are useful.

1. Search [existing issues](https://github.com/BrazeDaGreat/bit-focus/issues) before opening a new one.
2. Fork the repository and create a branch from the current default branch.
3. Install dependencies with `pnpm install`.
4. Make a focused change that follows the existing TypeScript, React, Tailwind, and shadcn/ui patterns.
5. Run `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm lint`, and `pnpm build`. Run relevant browser tests for interaction changes.
6. Open a pull request explaining the problem, solution, test steps, and any visible UI changes.

For larger features or changes to persistence and sync behavior, open an issue first. Include screenshots for UI changes and note any IndexedDB schema, import/export, or backward-compatibility impact.

Please do not include API keys, authentication tokens, webhook URLs, personal exports, or other private data in issues, commits, or screenshots.

## Architecture

BIT Focus uses:

- [Next.js 15](https://nextjs.org/) with the App Router and Turbopack
- [React 19](https://react.dev/) and TypeScript
- [Tailwind CSS 4](https://tailwindcss.com/) with shadcn/ui and Radix primitives
- [Dexie.js](https://dexie.org/) over IndexedDB for local persistence (currently schema version 19)
- [Zustand](https://zustand.docs.pmnd.rs/) and React Context for application state
- [PocketBase](https://pocketbase.io/) for optional authentication, sync, and shared note snapshots
- [Recharts](https://recharts.org/) and React Big Calendar for analytics and scheduling
- [TipTap](https://tiptap.dev/) for rich text notes
- [Vercel AI SDK](https://ai-sdk.dev/) for optional AI chat

The main application routes live in `app/`, shared interface components in `components/`, state stores and contexts in `hooks/`, and persistence/integration code in `lib/`.

## Upgrading older installations

- **Database v13 (tasks migration):** Converts issues into tasks with stable identities, preserving project notes and links, issue dates and completion, and milestone names in retained data. Legacy milestone budgets, payment states, project versions, and saved filters remain in storage and backups. The upgrade resets the sync pull cursor once so previously unknown task records are fetched.
- **Database v17 (`v0.24.1-beta`):** Adds `timeblock_templates` and repeating timeblock fields. Restoring a pre-v17 backup keeps templates already on the device.
- **Database v18 (`v0.25.0-beta`):** Adds `reward_ledger` and converts legacy focus-minute reward points to gems (1 focus hour = 1 gem). Restoring an older backup rebuilds the gem balance from that backup. Update all synced devices, as older clients record points under the legacy model.
- **Database v19 (`v0.25.2`):** Adds the device-local `note_versions` table for page history (up to 50 versions per page; not synced or backed up) and uses the `focus_shares` PocketBase collection for short read-only note links.

Task deadlines, estimates, and focus time are distinct. Date-only deadlines retain their calendar day across time zones. Existing focus history is kept; only sessions started from a task gain task/project attribution. Calendar blocks can link to a task without adding scheduling fields to the task.

Run `pnpm test` for unit and persistence regressions. For browser checks, install Chromium with `pnpm exec playwright install chromium`, start `pnpm dev --port 3001` in another terminal, then run `pnpm test:e2e`. For release verification, stop the dev server and run `pnpm check:release`. Playwright starts and stops its own production server. Offline service-worker behavior is enabled only in production. See the [v0.26.4 LTS checklist](./docs/release-0.26.4.md) for upgrade and device checks.

## License

BIT Focus is available under the [MIT License](./LICENSE.md).
