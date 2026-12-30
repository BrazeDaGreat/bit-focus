// The version number itself lives in ./version.ts so small consumers do not
// have to load this whole file. Re-exported here for existing importers.
export { VERSION } from "./version";

const CHANGELOG = `
## \`v0.26.4 (LTS)\` (2026-12-29) — Stabilization
- The timer fades between focus, pause and break states while keeping the controls in place. The end button reads “Discard session” until you’ve focused for one minute, then “End & save”.
- After a session saves, one summary shows your focus time, linked task, tag and gems credited. Routine updates and backup reminders wait until focus ends, even while paused.
- Added 38 ambient sounds for a total of 56. Search for rain, wind, a quiet library or a purring cat. Selected sounds stay at the top with their names and volume controls. Sounds fade in and out when you toggle them or pause and resume the mix.
- In Projects, task checkboxes fill lightly on hover or keyboard focus. Completing a task shows a tick, strikes through the title and gently closes the row. Undo a completion or deletion on desktop, tablet or phone, including inside task details.
- Brain dump highlights invalid fields and lets you jump to the first issue. Drafts that match an existing task title show the project and ask before adding another copy.
- Undo calendar moves, resizes, edits and deletions, including changes to repeating blocks. Dragging or resizing shows the proposed times and duration. Overlaps are highlighted and still allowed.
- “Running late?” shows which blocks will move, their new times and any conflicts before you shift the day.
- Notes remembers your reading position when switching pages. Open a body-text search result from Notes or the command palette to jump to the match and highlight it briefly.
- Notes, task notes and the notepad now use the same save indicators. Offline edits still save on this device. If a share link can’t be copied, the link is selected for manual copying.
- AI chat keeps partial replies after a connection failure. Choose “Retry response” to continue, even after reopening the conversation.
- Gem balances count up and down as you earn and spend. Reward estimates show the focus tag and hourly rate used in the calculation.
- Week in review highlights the largest increases and decreases in focus time by tag compared with the previous seven days. Charts share date formatting, hover feedback and range controls.
- The command palette suggests recent pages and frequently used actions. Open dialogs keep shortcuts local and return keyboard focus to the opener when possible.
- Phone drawers have a close button, clearer touch feedback and room for the keyboard. Drag the header to dismiss while scrolling the list or editing fields safely. Loading placeholders better match the timer, tasks, Notes and AI chat.
- Projects puts a distinct quick-add field directly below the project title. Search stays visible, and the Filters button shows how many filters are active.
- Added saved tag suggestions to Brain dump. Add or remove tags on each draft in Review tasks before saving.
- Brain dump applies a matching saved tag to every task under a project heading. A heading like “Studio (All due today)” also sets the shared deadline unless a task has its own date.
- Fixed: Pending focus sessions from different tabs no longer overwrite each other, and recovery data from the previous beta remains supported.
- Fixed: Focus sessions, gems, and loan repayments save together, so a failed save can be retried without losing a session or crediting it twice.
- Improved: Timer recovery handles damaged settings, invalid timestamps, and stale timer ticks more safely.
- The top-bar mini timer fits the clock and controls, making extra room for a calendar block label only while the block is active.
- Fixed: Cache failures no longer prevent access when the network is available, and tablet Stats is available offline.
- Technical: Updated regression checks for Notes, Calendar, Tasks, and tablet navigation. Added a release verification command and an LTS readiness checklist. Upgrade, live sync, real-device, Firefox, Safari, and full-day stability checks remain outstanding.

## \`v0.26.3-beta\` (2026-12-28) — Pocket Timer & Stability
- Changed: Phones have a new, simpler interface with three tabs: Timer, Tasks and More. The app opens on the timer, and text and buttons are larger throughout. Desktop keeps its layout.
- Changed: The phone timer shows large minutes, the task or tag you're focusing on and one main button. The screen fills from the bottom as time passes. While focus runs, only Pause, your task and Full screen stand out. Pause first to end a session; it's saved as before.
- Added: Tap the task on the phone timer to choose another task or a tag. If a session is running, the time so far is saved first.
- Added: Tap the focus and break lengths on the phone timer to change them in a drawer, without leaving the timer.
- Added: Full screen has its own button on the phone timer, and starts the task you chose.
- Changed: Tasks on phones is one list: Due, Starred, then Everything else. Tick a task off, press play to focus on it, or add one at the bottom with the same shorthand as on desktop.
- Improved: Brain dump works on phones: tap AI next to Add a task, and type or paste a rough list. It opens in a drawer with larger controls for reviewing projects, deadlines and estimates.
- Added: Two buttons beside Standard and Pomodoro on the phone timer. Details opens your focus history in a drawer, and ambient sounds opens a mixer that keeps playing after you close it.
- Changed: More lists Calendar, Notes, AI chat, Rewards, History, Ambient sounds, Theme, Settings and your account on phones.
- Removed: Phones no longer show the dashboard, session goal, multitask, YouTube, notepad, quick message, task filters, weekly review or project editing. They stay on larger screens, and +5 min stays in Full screen.
- Changed: Tablets have their own interface with Timer, Tasks, Calendar, Notes, Stats and More, in a bar along the bottom when upright and down the left when sideways. Text and controls are sized for a finger. Browser windows from 768 to 1023 pixels wide use it too.
- Added: A tablet timer with a large clock that fills as time passes and your tasks beside it, or below it when upright. Tap a task to put it on the timer. The goal, +5 min, the current time block, multitask, recent sessions, Details, manual sessions, ambient sounds and music are on the same screen. While focus runs, the task list and lower tools fade back.
- Added: A Stats tab on tablets with the focus charts and summaries from Home, and a link to all sessions.
- Changed: On tablets, More lists AI chat, Rewards, History, Ambient sounds, Notepad, quick message, Theme, Settings and your account.
- Improved: Calendar fits all seven days on tablets. When upright, its side panel opens from a button.
- Improved: On phones and tablets, messages appear at the top, and large buttons move below the text instead of squeezing it.
- Improved: Section tabs in Settings are easier to tap on phones, and the open section stays in view.
- Fixed: Sideways scrollbars are as thin as the others in Calendar, Settings, Notes and everywhere else.
- Added: If a page stops working, a recovery screen offers Try again, Reload and Export backup. The sidebar and a running timer carry on.
- Added: Choose what a reload does to a running timer in Settings → Timer: Keep running, Pause and ask, or Pause. Pause and ask is the default: the timer pauses, and a message says how long you were away and offers to resume. Closing and reopening the tab counts as a reload.
- Added: After your first saved session, the app asks the browser to protect your data from automatic cleanup. Browsers that need your permission show a short explanation first.
- Added: A backup reminder, at most once every 14 days, for anyone with 10 or more sessions, no account, no automatic backup and no recent backup file. It never appears while the timer runs.
- Added: Updates wait for you. When a new version is ready, a message offers Reload; a running timer keeps running through it, and other open tabs keep working on the version they started with.
- Fixed: If the browser can't open your saved data, the app says so and lets you try again. It used to show the first-time setup, which could overwrite your profile.
- Fixed: Lists that fail to load show what went wrong with Try again, instead of an empty list, zero totals or a loading screen that never ends.
- Fixed: Opening the command palette or receiving synced changes no longer blanks the Projects page or clears text you were typing there.
- Fixed: Changes that can't be saved now say what wasn't saved and offer Retry where it is safe to repeat. Dialogs stay open with what you typed.
- Fixed: "Couldn't save" on a note stays visible while you keep typing, until a save succeeds.
- Fixed: Renaming or deleting a reward category can be retried if it fails, without leaving items behind.
- Improved: Pages download much less before they open: Notes about 60% less, AI chat 45%, Focus 39%, Projects 32% and Calendar 20%. Editors, charts, dialogs and the music player load when you need them, and still work offline.
- Improved: Moving between pages reuses data already loaded, and reads it again only after something changed. Loading placeholders appear on the first load only.
- Improved: While the timer runs, only the clock itself redraws each second, not the whole page around it.
- Improved: Projects, Focus, Calendar, Rewards, Settings, AI chat, Focus history, Changelog and shared notes show their layout right away while loading.
- Removed: Seven packages the app no longer needs. Dates now use one library throughout.
- Technical: Data stores share one change-aware loader that also notices writes from other tabs, covered by new tests along with storage care and app updates.

## \`v0.26.2-beta\` (2026-12-27) — Brain Dump
- Added: Brain dump in Projects turns a rough task list into drafts using your existing AI configuration. It extracts task details into Notes, deadlines and time estimates, and can group tasks across multiple projects. Review and edit drafts, assign unmatched projects, or skip tasks before adding the batch.
- Improved: Review task deadlines with a themed calendar and a time picker with separate hour, minute and AM/PM controls.
- Improved: AI settings and the chat model selector show readable model names. Choose a default model in AI settings before using AI features; the app no longer picks one automatically.
- Improved: Task filters, repeat settings, AI answer destinations and calendar month and year menus use themed controls. Calendar block times can be entered as 24-hour times, and custom colors can be adjusted by hex or RGB.
- Improved: Best hours in Week in review has its own range menu. It, Daily focus and Where the time went now offer the same ranges: 7 days, 2, 3, 4 or 8 weeks, 3 months and 6 months. Daily focus starts at 4 weeks instead of 30 days.

## \`v0.26.1-beta\` (2026-12-20) — Multitask & Tag Filters
- Added: Select tags in Focus history (Details) to show only their time in the bar and pie charts. Select more than one to compare them, and select a tag again to remove it. When no tag is selected, or Show all is pressed, every tag is shown again. Total and Daily average follow the selection.
- Added: Multitask on the Focus page. While focus is on the clock, choose Multitask under the session actions and pick a second tag. When the session ends, the time from that moment is saved under both tags, as two sessions. The second tag earns no extra gems and is removed when the session finishes, resets or is replaced. Select the second tag to change it, or × to stop multitasking.
- Fixed: Connected Discord and GitHub accounts no longer sign out when the server's network edge briefly blocks or fails a session renewal. Only the account server itself can end a session now.
- Improved: If a session does end, a message says so and offers Reconnect with the same provider. Sync picks up where it stopped, and nothing on this device is removed.
- Fixed: Calendar’s Day and Week views again group consecutive focus sessions with the same tag and task when the gaps are 30 minutes or less. Select the block to edit an individual session. Focus totals exclude the gaps.
- Improved: Calendar blocks show start and end times with AM/PM when there’s room. Narrow blocks put the end time on a second line.

## \`v0.26.0-beta\` (2026-12-12) — Calendar & Focus
- Added: Plan a time block without a tag, or choose No tag to clear one.
- Added: Choose Create manual focus session on a planned block to review its date, time, duration and tag before logging it. Repeating blocks use the day you clicked. The plan stays in place, and the session keeps any linked task and project.
- Added: Type the start date when adding a focus session manually, or choose it from the calendar.
- Improved: Day and Week views use larger titles and times that grow with calendar zoom. Long titles wrap when there’s room, and focus session pills show horizontal labels when they don’t overlap a plan.
- Changed: Where the time went shows total focus, a segmented bar and each tag’s share. Choose the last 7 days or 2, 3, 4 or 8 weeks. Select a tag to set its weekly goal.
- Changed: Daily focus has its own range, starting at 30 days. See your daily average, best day and days focused above a chart that fills the card.
- Changed: Week in review keeps comparisons beside the numbers. Select Completed to see the task list.
- Changed: Consistency fills the card with a yearly heatmap and four stats. Select a day to see focus time and session count, then open it in Calendar. Previous years show their longest streak.
- Changed: Manage tags opens a dialog on desktop and a drawer on phones. Saved tags and weekly goals come first, with a compact form for new tags and confirmation before removal.
- Changed: Date fields use the app calendar throughout. Jump to a month and year when setting your date of birth, or clear the date to leave it blank.

## \`v0.25.4 (LTS)\` (2026-12-06) — Notes Page Types & Themes
- Added: Built-in Notes page types via New page, including the existing Note alongside Journal, Timeline, Canvas, and Kanban.
- Added: Dated Journal pages with a side editor and themed calendar.
- Added: Timeline pages show named milestones and spans on one monthly calendar, with today’s events and the item list below. Select an event to open it, or select a date to filter the list.
- Added: Canvas pages with inline rich text editing via double-click, draggable cards, and drawing or deleting connections on the board.
- Added: Kanban pages with fast idea capture, columns, card movement, and full-note cards.
- Fixed: Page history displays the saved content of earlier versions before you restore them.
- Added: Pure-black AMOLED theme and paired Glacier, Apricot, Lavender, and Sage themes.
- Changed: Renamed the previous AMOLED theme to Amethyst Dark, migrated Evergreen to Sage Dark and Nord/Blue Night to Glacier Dark, and widened the theme picker while retaining the light blue, orange, purple, and Amethyst+ palettes.
- Added: Manual focus sessions can earn gems. The manual entry form shows how much you can earn based on the duration and tag rate, and lets you choose whether to collect it. Undo removes the session and reverses its rewards.

## \`v0.25.3-beta\` (2026-11-14) — Calendar Preferences & Settings
- Fixed: Calendar zoom (Compact, Normal, or Expanded) and the selected day, week, or month view now survive refreshes and return visits on this device. Existing Show filters and session and planned-block styles are preserved. Calendar links still open the view they specify.
- Changed: Settings shows one section at a time. Pick Profile, Account, Timer, Rewards, Notifications, Data, or Features from the list on the left (or the chips on phones) and only that section opens, so there is no long page to scroll through. Each entry still shows how that section is set up, and links such as Settings → Data open the right section.
- Changed: Every Settings section uses the same layout: settings grouped in soft panels, one setting per row, and one button style, with only the main action filled. The bordered boxes inside sections and the small capital headings are gone.
- Changed: Account is quieter. Sign out, Download pre-sync backup, Delete the cloud copy, and Delete account moved into the ⋯ menu beside your name, which a right-click on that row also opens. The sync record (last sync, waiting changes, last device, sign-in provider) folds away under Sync details.
- Changed: Reward webhook messages (Post redemptions, Post earnings, and the smallest earning to post) moved from Rewards to Notifications, next to the webhook URL they use. Post timer updates now applies as soon as you switch it, once a webhook URL is saved.
- Changed: Settings → Data is shorter. Browser storage shows the space used, a meter, and one line on whether it is protected; Last complete backup shows when it ran. Automatic backup and the backup file controls sit together under Backups.
- Changed: Pomodoro settings, in Settings and on the Focus page, use the same soft panels. Focus durations use the focus colour and breaks the break colour, matching the timer.
- Added: Type any Pomodoro duration. Click a value such as 5 min, in Settings → Timer or the Focus page's Pomodoro settings, type a number like 7, and press Enter or click away to save it. Escape cancels. Values stay within each setting's limits (1 to 180 minutes for focus, for example).
- Fixed: The Pomodoro + and − buttons step along 5-minute marks, so going down to 1 minute and back up lands on 5 again instead of 6, and a typed 7 moves to 10 or 5.
- Added: "Edit Pomodoro timings" in the command palette (Ctrl + K) to adjust focus, short-break, and long-break durations, change the number of focus blocks before a long break, or choose a preset. Timings save immediately, even in Standard mode, while switching between Pomodoro and Standard stays a separate command.
- Fixed: Tab and Shift + Tab in a Notes list indent and outdent the item again instead of jumping to the page outline. On an item that can't move further, such as the first item of a list, Tab now does nothing rather than moving you out of the page. This works the same in bulleted, numbered, and to-do lists; Tab in code blocks and tables is unchanged.
- Changed: The page outline on the right edge of Notes pages and shared pages opens on hover only, and Tab no longer moves to it.
- Removed: The Shortcuts section in Settings. Press Ctrl + K for the command palette or ? for every shortcut; the Settings list shows both keys.
- Changed: The Keyboard shortcuts help dialog (?) is wider and lays out shortcut groups across three columns on large screens, two on medium screens, and stacked groups in the phone drawer.
- Changed: The sidebar theme picker now groups themes into Dark themes and Light themes, with System shown separately above them.

## \`v0.25.2 (LTS)\` (2026-11-10) — AI Chat
- Added: Search the Projects task list by title, notes, or tag, and combine tag, priority, and overdue filters. Matching subtasks appear with their parent for context. Clear filters returns to the full list, and the controls fit on phones.
- Added: Settings → Data shows estimated browser storage use and capacity, whether storage is protected from automatic cleanup, and an option to request protection when supported. It also shows the last complete backup download or successful Discord upload recorded on this device. Complete backups include note images and task attachments; automatic backups without files do not count. Downloads are recorded when they start, since the app cannot confirm that the file was saved.
- Added: The command palette searches Notes page contents as well as titles and shows matching text snippets. Search supports formatted pages and older HTML pages, excludes templates and Trash, and caches extracted text to keep searching responsive.
- Fixed: Calendar event text no longer flickers while the timer runs. Event labels keep their measurements across clock updates, and Calendar, Projects, Home task lists, Settings, and quick jot no longer subscribe to the timer's per-second clock when they only need its status or settings.
- Fixed: Existing AI Chat code blocks and checkboxes keep their rendered content when the timer updates instead of remounting every second.
- Changed: AI Chat is stable. Removed the Beta label from navigation and the page title.
- Added: Type @ in chat to select specific projects, tasks, and Notes pages from a floating picker. Attached sources are shown as removable chips and saved with each message.
- Fixed: The chat composer uses one clean outline, with attachment suggestions in a popup above it instead of an expanding panel inside the message box. Typing @ opens the picker again immediately after selecting a source. Attachment pills highlight and strike through on hover; click a pill to remove it.
- Added: Source links for AI answers using projects, tasks, or focus sessions. Focus sources include the date range and open the matching sessions in Focus Table.
- Added: Save an AI answer as a new Notes page or append it to an existing page.
- Added: Chat history search now includes message contents and shows matching snippets.
- Added: Branch a conversation from an assistant reply without changing the original conversation. Unapproved actions are excluded from the branch.
- Added: Export conversations as Markdown from the thread or history menu, including source references.
- Added: Share a Notes page as a read-only link. Press Share at the top of a page, then Create link. Anyone with the link can read the page without a BIT Focus account. When you're signed in, the link is short and includes images. Later edits stay private until you press Update link, and Stop sharing turns the link off. When you're signed out, the page is stored inside the link itself, so the link is longer and leaves images out.
- Added: Shared pages open in a reading view with the page's icon, title, edit date, and reading time. Readers can copy the link, export the page as a PDF, download it as Markdown, and switch themes. Shared pages are hidden from search engines and say they were written in BIT Focus.
- Added: Page outline on the right edge of Notes pages and shared pages. Each heading has a faint mark, and the section you're reading is highlighted. Hover over the marks, or Tab to them, to see every heading, then click one to jump there.
- Added: Page history. Choose Page history from a page's ⋯ menu, or right-click the page in the sidebar, to see earlier versions of the page grouped by day. Each version shows when it was kept, why, and how many words it had compared with now. Select one to read it, then press Restore to put it back. Your unsaved typing is saved first, and the page as it was before the restore is kept too, so Undo in the message (or Page history) brings it back.
- Added: A version is kept when you come back to edit a page after a break, before an edit removes most of a page, and before another device's changes replace this one. If this device had changes it hadn't sent yet, they're always kept, so two devices editing the same page no longer lose one side's work for good. Up to 50 versions are kept per page. History stays on this device: it isn't synced or included in backups, and deleting a page forever deletes its history.
- Added: Search focus history from the command palette (Ctrl + K). Type a tag (uni), a day (yesterday, nov 3, mon, or 2026-11-03), or both (uni yesterday) to see the total focus time and number of sessions. Select a result to open those sessions in Focus Table.
- Technical: Added the \`focus_shares\` collection, with its schema in \`pocketbase/focus_shares.json\`. Anyone can open a share by its ID. Only the owner can list, update, or delete it. Short-link snapshots are capped at 4 MB, and the largest images are removed first if a page is too large. Added tests for share snapshots and embedded links.
- Technical: Added the device-local \`note_versions\` table (database version 19). Sync collections can now act before a pulled record replaces or deletes a local row, which Notes uses to keep page history. Added tests for sync merging (stamp order, tie-breaks, deletes, duplicates in one batch, references that arrive out of order, and collections from newer versions), page history, and focus history search. The test command now runs every file in \`tests/\`. Split the AI Chat page and onboarding into smaller components, and removed the empty \`app/old\` folder.

## \`v0.25.0-beta\` (2026-11-08) — Gems & Rewards
- Changed: Reward points are now gems, shown with a gem icon everywhere: the shop, the balance, the TopBar, notifications, and AI Chat. One hour of focus earns one gem. Your balance and item prices were converted to match, so they're worth the same amount of focus as before (a balance from 100 hours of focus now reads 100.00 gems).
- Added: Earn rates per tag. Settings → Rewards sets how many gems an hour of focus earns overall (1 by default) and lets each tag earn more or less, such as 1 gem an hour on #uni and 0.5 on #chores. Nudge a tag's rate up or down, type a value, or set it back to the overall rate. A rate of 0 means the tag earns nothing.
- Changed: The Rewards page is redesigned to match the rest of the app. The top part is for spending: your balance with your savings goal, loans, and discounts, followed by the shop. Under a Review divider you can see where your gems came from and went.
- Added: A gem history. Every change to your balance is recorded: focus sessions, redemptions, gems added or thrown away, and loans and repayments. Recent activity on the Rewards page lists them by day, and you can right-click one to undo it.
- Added: Undo for redeeming, deleting an item, adding or throwing away gems, and loans.
- Added: Right-click a shop item to redeem, edit, duplicate, pin it to the top, save up for it, hide it, move it to another category, or delete it. A quiet button on each card opens the same menu on touch screens. The old ⋮ menu is gone.
- Added: Your own categories. Add, rename, reorder, or delete them by right-clicking a category. Categories with no items are hidden.
- Added: More icons for shop items, or type any emoji.
- Added: Search the shop and sort it by price, last redeemed, most redeemed, or name. Hidden items can be shown again from the view menu.
- Added: Items you can't afford yet show how far off you are, as a progress bar and how many gems and how much focus time are left, instead of fading out. Every price also shows roughly how much focus it takes to earn.
- Added: Shift-click Redeem to skip the confirmation. Press Enter in the confirmation to redeem.
- Added: Savings goal. Choose "Save up for this" on an item to track it on the Rewards page and as a ring around the gem in the TopBar.
- Added: Limits on how often you can redeem an item, such as once a day or three times a week. Set them when you add or edit the item; they're optional.
- Added: Prices that rise each time you redeem an item in a week and reset every Monday. They're optional and set per item.
- Added: Bundles. Group several items into one with its own price. Redeeming a bundle counts toward the limits of everything in it.
- Added: Real loans. A loan is paid out now with optional interest and is repaid automatically from a share of each focus session's gems, or by hand. What you owe shows on the Rewards page and in the TopBar's hover card.
- Added: A debt limit in Settings → Rewards sets how far below zero a redemption can take your balance (none by default). This fixes being able to keep redeeming once your balance was negative.
- Added: Rewards stats: earned against spent for the last 8 weeks, your most redeemed rewards, spending by category, and earnings by tag.
- Added: AI Chat's Rewards context now sees your gem history: balance, what you owe, what you earned and spent this week and month, your top rewards, earnings by tag, your earn rates, and your goal.
- Added: Optional webhook messages for redemptions and for earnings above an amount you choose, turned on in Settings → Rewards.
- Added: Rewards in the command palette (Ctrl + K): redeem an item by name, add or throw away gems, take a loan, or repay one.
- Changed: Balance controls live in one place, the Rewards page. The TopBar points drawer is gone; the gem pill links to Rewards and shows your balance, what you earned today, what you owe, and your goal when you hover over it.
- Technical: Added the rewards ledger table (database version 18) with sync, backup, and restore support. Restoring a backup made before this version rebuilds the balance from that backup. Update BIT Focus on all your devices: an older version still records points the old way, and those don't reach the new balance. Added tests for gem conversion, earn rates, loans, price steps, limits, and summaries.
### \`v0.25.1-beta\` (2026-11-09) — Projects on Mobile
- Fixed: Calendar's Unscheduled section now hides tasks that already have planned blocks, with its count reflecting only unscheduled tasks. Tasks with a due date show it beneath their details, including the time when set.
- Changed: On phones, the Projects page opens straight into your to-do list instead of a grid of project tiles. Projects are now filter chips in a row you can swipe across the top: All tasks, No project, each project, and archived projects. Each chip shows how many tasks are open and a red dot when something is overdue.
- Changed: On phones, the add-task box floats just above the bottom tabs so it stays in reach however long the list gets. Inside a project it says which one you are adding to, such as "Add to University…". Typing in it no longer zooms the page on iPhone.
- Improved: Task rows on phones are a little taller, with a bigger tap area around the checkbox and the focus button.
- Changed: "New project" on phones is the dashed "Project" chip at the end of the filter row.
- Added: Controls for the landscape timer on phones. Double-tap the black screen to bring them up: pause or resume, reset (or skip a break), and +5 min in Pomodoro, plus Exit. Tap the clock or leave them alone for a few seconds and they go away, leaving the screen black again.
- Added: Display settings in the same panel. Brightness goes from full down to a faint 1%, with finer steps at the dim end. The digits can be white, amber, red (easiest on your eyes at night), or the colour of the current phase. The clock comes in three sizes, and you can hide the phase label. Your choices are remembered on this device.
- Improved: The landscape timer dims as one. The clock, the label, and the controls all follow the same brightness setting. The controls use outlines on pure black instead of lit buttons, and never go fully dark, so you can always find them to turn the brightness back up. The close button is now Exit inside the controls, so nothing is lit in the corner anymore.
***

## \`v0.24.0 (LTS)\` (2026-10-30) — Save, Recover & Keep Working
- Improved: Finished focus sessions save in one operation. Reward points, the saved-session message, and completion webhooks wait until focus history is stored.
- Fixed: Changing timer modes while paused could discard accumulated focus. Switching modes now finishes eligible focus time first, then starts the new mode from zero, keeping the timer running or paused as it was. Break time is never carried into focus.
- Fixed: Short pauses could inflate recorded session lengths. Saved durations now exclude pauses, and session records, completion messages, and earned points use the same active time.
- Added: Failed focus saves stay on this device with a Retry action and are retried after reload. Stable session identities prevent retries from duplicating saved stretches or awarding their points twice. If browser storage cannot keep a recovery copy, the message asks you to keep the tab open.
- Fixed: Finishing a session before opening Rewards could overwrite the existing points balance. Pomodoro review entries now wait for the focus session to save, including sessions recovered after reload.
- Improved: Task notes show whether changes are saved, saving, or waiting for a retry. Saves run in order, so a slower earlier write cannot replace newer typing, and refreshing task data cannot overwrite pending local edits.
- Added: Task-note recovery drafts are kept as you type and restored after reload. Notes flush when you leave a task, hide the app, or close the editor. Failed saves retain the latest draft with a Retry save button; trashed tasks keep their drafts until restored.
- Fixed: Manual exports from Settings now include note images and task attachments, matching the data menu and command palette. Manual backup downloads include files by default.
- Improved: Restoring a backup validates its contents and shows record counts, file coverage, and missing note images before asking you to replace saved data. Invalid files leave existing data untouched, and a failed settings write rolls back the database replacement and restores the previous local settings.
- Changed: Automatic backups remain small by omitting note images and task attachments. Settings explains this, and their filenames include "without-files". Older backups still restore; the preview explains which existing files will be kept when file collections are absent.
- Changed: Local note drafts and pending focus saves stay on their original device. They are excluded from backups and cannot be replaced by recovery state imported from another browser. Account session tokens remain excluded.
- Technical: Added regression coverage for timer saves and retries, task-note recovery and task switching, complete backups, and restore confirmation. Updated the README to match the current workspace and explain backup coverage.
### \`v0.24.1-beta\` (2026-10-31) — Plan Your Day
- Added: A "Now" card on Home shows the time block you planned for right now: its task, how far through it you are, the minutes left, and how it splits into Pomodoros. "Start block" starts the timer with the block's tag, task, and timer mode in one click. The next block sits underneath, and between blocks the card says when your free time ends.
- Added: A day strip under the Now card lays out today's blocks with a marker for the current time. Tap a block to open that day in the Calendar.
- Added: The Focus page shows the current block beside the timer, with a "Start block" button. Picture in picture and the mini timer show the block's name and time left.
- Added: When a block you started ends while the timer is running, a message asks whether to stop the timer (your focus is saved) or keep going. It never stops the timer on its own.
- Added: Repeating blocks. Set a block to repeat every day, on weekdays, or on chosen days of the week, with an optional end date. Editing, moving, resizing, or deleting one occurrence asks whether it applies to only that one or to the whole series.
- Added: Drag a task from the Calendar's task list onto the grid to plan time for it. The block links to the task, uses its tag, and lasts as long as its estimate (an hour when it has none). "Plan" drops a task into the next free slot without dragging.
- Added: Day templates. Save a day's blocks as a template, such as "Deep work day" or "Uni day", then apply it to a day, to Monday–Friday, or to the whole week. Templates sync and are included in backups.
- Added: "Running late?" pushes the rest of today's blocks back by 15 minutes, 30 minutes, or an hour, or pulls them 15 minutes earlier.
- Added: Each block shows how it splits into Pomodoros at your lengths, such as "4 × 25/5", and can switch the timer to Pomodoro or Standard when you start it.
- Added: Type a time range to plan a block. In Projects, "Essay draft tomorrow 2-4pm #uni" adds the task and plans a linked block for it, and fills in the estimate from the block's length if you didn't give one. In the command palette (Ctrl + K), the same text plans a block on its own. Ranges like 2-4pm, 9am-12:30pm, 14:00-16:00, "from 2 to 4pm", and "2pm for 1h" all work. With a range, a date like "tomorrow" sets the block's day; "by", "due", "before", and "until" still set the task's deadline.
- Changed: The Calendar is redesigned to be calmer. A side panel has two parts: Plan (month picker, unscheduled tasks, templates, and day shifts) and Review (the period's focus total, sessions, and top tags). All filters (focus sessions, time blocks, task deadlines, and tags) are in one "Show" menu that remembers your choices.
- Changed: Planned blocks are soft, tag-tinted cards showing the title, time, and Pomodoro split, and focus sessions run as a slim strip along the edge of each day, so your plan reads first. Creating or editing a block opens a small panel next to it with the title or linked task, tag, time, repeat, and timer mode.
- Added: The Calendar opens to a specific day from links, such as from the Home day strip.
- Improved: Task details list upcoming blocks for the task, including repeating ones.
- Technical: Added the timeblock template table and repeat fields (database version 17) with sync, backup, and restore support. Restoring a backup made before this version keeps the templates already on this device. Added tests for repeat expansion, current-block lookup, Pomodoro splits, templates, time-range parsing, and template backups.
### \`v0.24.2-beta\` (2026-10-31) — Calendar Polish
- Added: Right-click anywhere on the Calendar for a menu that fits what you clicked. On empty time: add a block there or plan a task into it. On a day: open it, save it as a template, apply a template, or shift the rest of today. On a block: edit, start, change its tag or timer mode, or delete it (only this one or the whole series). On a focus session: edit it. On a deadline: open the task.
- Changed: Show and Zoom moved out of the header into the right-click menu. A single "View options" button in the header opens the same menu on touch screens or from the keyboard.
- Changed: Day templates are managed from the right-click menu: save, apply to a day, to Monday–Friday, or to the whole week, then rename or delete. The Routines section in the side panel is gone.
- Added: Choose how focus sessions look (slim pills or full blocks) and how planned blocks look (solid cards or the see-through tinted style), from the right-click menu. Your choice is remembered.
- Changed: Month view is now an overview. Each day shows its focus total, a thin bar split by tag, and quiet planned and due counts, with a short month summary above. Click a day to open it.
- Fixed: Dates in the day and week headers were cut off, and task deadlines were drawn over them. Deadlines now sit in their own row under the dates, with "+n more" when there are many.
- Fixed: The block editor could run off the top of the screen. It's now compact (one row for the date and times, a searchable tag picker, and shorter repeat and timer controls) and always stays on screen.
- Fixed: The time you selected disappeared behind the editor. The selection now stays outlined while you plan, and the editor opens beside it instead of on top of it.
- Fixed: Clicking outside an open editor opened a new one where you clicked. It now just closes the editor.
- Improved: Unscheduled tasks in the Calendar show their project.
- Changed: Home's Now summary is smaller and sits inside the Today panel, with a compact strip that covers only the hours you've planned. It disappears on days with no blocks.
- Added: Home's Now summary shows how much time you've planned for today. Overlapping blocks are counted once.
- Changed: Times use the 12-hour clock everywhere: calendar blocks and sessions, the selection outline, toasts, the Focus session log, the focus table, subtask deadlines, and the last automatic backup.
- Changed: The "Plan" button is gone from the Calendar's unscheduled task list to keep it uncluttered. Drag a task onto the calendar, right-click a time to plan a task there, or focus a task and press Enter to drop it into the next free slot.
- Fixed: The second line of notifications was hard to read in most themes. It now uses the theme's own muted text colour.
### \`v0.24.3-beta\` (2026-11-07) — Quality of Life
- Added: Repeating tasks. Set a task to repeat every day, on weekdays, on chosen days of the week, every few days or weeks, or monthly, with an optional end date. Completing it creates the next one with its deadline moved forward. Typing "every mon", "daily", "every 2 weeks", or "monthly" in the task box sets the repeat, and repeating tasks show a small repeat icon.
- Added: Right-click a task (or long-press it on touch) to snooze its deadline to tomorrow or next week, pick a new date, or remove it, alongside the task's other actions.
- Added: Log time on a task you worked on away from the timer. Add 15 minutes, 30 minutes, or an hour, or type an amount like "2h" or "1h30", and edit or clear it later. Logged time counts toward the task's actual time next to its estimate, and task details show how much came from focus sessions and how much was logged. It doesn't add focus sessions or reward points.
- Added: Tasks in the command palette (Ctrl + K). Search by title, project, or tag. Enter starts focusing on the task, and Shift + Enter opens it in Projects.
- Added: Jot down a stray thought without leaving what you're doing. Press J anywhere to open a one-line box, type, and press Enter. The thought goes into the Notepad with the time (and the session's tag if the timer is running), and the timer keeps going. Right-click a jot in the Notepad to tick it off or delete it, or to clear finished or all jots.
- Added: Choose a separate sound for when focus ends and when a break ends, from Chime, Bell, Soft marimba, Digital beep, Wood block, or None, with a preview button for each. A volume slider and a "Fade in gently" option sit beside them under Settings → Notifications. Existing setups keep the current chime at the current volume.
- Added: Weekly goals per tag, such as 10 hours on #uni. Home shows a small ring for each goal with how much you've focused this week (Monday to Sunday) and fills it in when you reach it. Every minute of focus on the tag counts, planned or not. Set goals by right-clicking a tag in "Where the time went", from the goals on Home, or in Manage tags.
- Added: "Summarise week" in Week in review asks your AI Chat model to write a review of the last 7 days: where your time went, what got done, what's carrying over, and a few gentle suggestions. The review is saved as a new page in Notes. If saving fails, the text is kept on this device so you can retry, copy, or download it.
- Fixed: The Notepad footer no longer crowds instructions and counts together. Compact Solve, help, and clear controls keep it tidy, with shortcuts and jot instructions in a help popover.
- Technical: Added tests for repeat parsing and scheduling, logged time, and the weekly review summary. No database version change.
### \`v0.24.4-beta\` (2026-11-07) — Stay Signed In
- Fixed: Connected accounts no longer sign out on their own after a few days. Your session is renewed when the app opens, every hour while it's open, and when you come back to it or reconnect to the internet, so sync keeps working as long as you open BIT Focus now and then.
- Fixed: A device clock that runs ahead no longer signs you out on startup. The server now decides whether a session has ended, and being offline never signs you out.
- Technical: Added tests for session refresh timing. No database version change.
### \`v0.24.5-beta\` (2026-11-08) — Links, Templates & Stars
- Added: Link notes to each other. Type [[ in a page to search for another page, or create a new one, and press Enter to link it. Links show the page's current icon and title, so renames carry through, and a link to a deleted page is greyed out. A quiet "Linked from" list at the bottom of each page shows the pages that link to it.
- Added: Note templates. Right-click a page and choose "Save as template", or make one from the Templates section at the bottom of the page list. Start a new page from a template from the page menu, or type /template in a page to insert one where you are typing. Meeting notes, Daily log, and Weekly review are there to start with. Templates stay out of the page list, search, links, and the weekly summary, and they sync like any other page.
- Added: Star tasks from the right-click menu or the star in the task panel. Starred tasks sit at the top of Due on Home, oldest first. Click one to start focusing on it, tick it off from there, or right-click it to unstar it or open it in Projects. A repeating task keeps its star when the next one is created.
- Added: Right-click a quick jot in the Notepad and choose "Make task". The jot is read the same way as the task box in Projects, so #tags, @project, !priority, ~estimates, due dates, and repeats all work, and the session's tag is used when you don't give one. The jot is ticked off, and the message lets you open the new task or undo it.
- Added: After an update, a small message names the new version and links straight to its release notes, which open with that release highlighted. Each device shows it once.
- Improved: Editing a focus session (from Focus or the Calendar) and adding one by hand now show an Undo button, like deleting and re-tagging already did. Reward points aren't affected.
- Technical: Added tests for starred tasks, note links, and templates. Template copies get their own copies of note images. No database version change.
***

## \`v0.23.0 (LTS)\` (2026-09-29) — Settings, Commands & Review
- Added: A Settings page. Profile, Account, Timer, Notifications, Data, Features, and Shortcuts each have their own section, with an index beside them that shows how each one is set up right now: your name, whether you're syncing, your Pomodoro rhythm, and when the last backup ran. On phones the index is a row of chips.
- Changed: Account management now lives inside Settings, including the full sync record, manual sync controls, pre-sync backup, and account actions. Old /account links open the Account section in Settings.
- Fixed: Settings now scrolls as one page, with section links and the active-section index following the document instead of a nested scroll area.
- Changed: The profile card at the top of the Sidebar now opens Settings. The profile popover it used to open had grown too crowded to use comfortably. Settings is also under "More" in the Sidebar, and the S key opens it.
- Added: Restore a backup and export one straight from Settings, next to the automatic backup switch.
- Changed: The Discord webhook has its own place under Notifications and saves separately from your profile.
- Added: A command palette. Press Ctrl + K (⌘ + K on Mac), or use "Search and commands" in the Sidebar, to start, pause, reset or extend the timer, skip a break, switch mode, set or clear a tag, pick a session goal, open picture in picture, jump to any page or open project, toggle the notepad, export a backup, or change theme. Typing a word that isn't a saved tag offers to tag the session with it. A strip at the top shows the live timer.
- Added: Keyboard shortcuts for the timer. + (or =) adds 5 minutes, N skips a break, and ] and [ step through your saved tags. The shortcuts dialog lists them all.
- Added: "Week in review" on Home. It covers the last 7 days: average session length and session count compared with the week before, how many Pomodoros ran to the end, focus per day split by tag, and a grid of your best focus hours over the last four weeks.
- Added: Pomodoro blocks now record whether they ran to the end or were stopped early, for the completion rate in Week in review. Blocks from before this version aren't counted.
- Changed: Picture in picture is redesigned in the app's own style. It has the Focus page's progress ring and phase colours, the Pomodoro cycle as dots inside the ring, the clock, the active tag, and dock-style buttons for start or pause, reset or skip, +5 minutes, and back to the app. It follows your theme, including when you change it while the window is open.
- Fixed: Picture in picture closed when you left the Focus page. It now stays open while you move around the app.
- Improved: The picture-in-picture timer is now always in step with the main timer, instead of syncing through storage four times a second. Space starts and pauses the timer from the window.
- Changed: Browsers without picture in picture now show a short note saying which browsers support it, instead of a pop-up alert.
- Added: AI Chat says so when you're offline. Sending is paused until you reconnect, and what you've typed stays in the box.
- Fixed: AI Chat now limits UI updates during streamed replies to prevent the React maximum update depth error.
- Fixed: Saving your profile could drop settings stored with it. Profile, webhook, and feature settings now save only the fields they change.
- Security: Saving your profile no longer writes your name, date of birth, and webhook URL to the browser console.
- Improved: Home loads faster. The page and greeting now appear straight away instead of waiting on the app to start, and the chart, heatmap, and command palette load only when needed.
- Fixed: The Due panel on Home no longer jumps the page around as your issues load in.
### \`v0.23.1-beta\` (2026-10-04) — Refactored Projects (1/2)
- Added: A landscape timer for phones: open it from the Focus dock for a full-screen, pure-black AMOLED view with just the timer and a small close button.
- Changed: Projects is now one simple page. A row of project tabs sits at the top, with the task box and the task list below it. The second sidebar, the Inbox, Today, and Upcoming views, the sort and group menus, and the daily capacity bar are gone.
- Changed: Milestones and issues are now plain tasks. Each issue becomes a task in its project, keeping its title, notes, and deadline. Milestone budgets and payment states stay in your data and backups but are no longer shown.
- Added: Each project tab shows how many tasks are open, with a thin bar underneath that fills as you finish them. "All tasks" shows every open task. "No project" appears when you have tasks outside a project.
- Added: Opening a project shows its name, how many tasks are done, how long you've focused on it, and its notes. The ⋯ menu edits or archives it, and archived projects are under "Archived" at the end of the tabs, where you can restore them.
- Improved: Adding a task is type and press Enter. The task goes into the project you're looking at, and the box stays ready for the next one instead of opening the task each time.
- Changed: Tasks with a deadline come first, soonest at the top, followed by the rest in the order you added them. Overdue deadlines are shown in red.
- Changed: Completed and deleted tasks fold away at the bottom of the list instead of having their own views. Deleting a task has an Undo, and deleted tasks can be restored or removed for good from Trash.
- Changed: Task details open in a side panel on every screen size, with only what you need: start focus, complete, project, deadline, estimate (15m, 30m, 1h, 2h, or your own), priority, tags, notes, and the time you've focused on it.
- Changed: Picking a task's project uses the app's own menu instead of the browser's. It shows "No project", your open projects, and archived projects in their own group, with a check on the current one. Arrow keys move through it and typing a letter jumps to a project.
- Changed: The deadline has its own date picker instead of the browser's. It offers Today, Tomorrow, and Next week with their dates, then a month calendar, and a "Clear deadline" button once one is set. The deadline reads as "Today", "Tomorrow", or a short date like "Fri, Oct 9", and turns red when overdue. Changing the date keeps any time already set on it.
- Removed: Saved filters, selecting several tasks at once, reordering with arrows, sections, setting a time on deadlines, and the Markdown preview for notes. Anything you'd already set is kept in your data.
- Changed: The New project dialog asks only for a name and optional notes, and opens the new project once it's created.
### \`v0.23.2-beta\` (2026-10-10) — Improved Offline
- Fixed: Opening BIT Focus without a connection crashed every page with "Application error". The app only kept the code each page needs on first load, so pieces that load later (the Home chart and heatmap, the command palette, sync) were missing offline. Every part of the app is now saved on your device when it installs, so all pages open offline.
- Improved: After an update, the offline app downloads only the files that changed and clears out the previous version. Updates are picked up straight away instead of waiting on the browser's cache.
- Removed: Excalidraw. Its page, the Sidebar and command palette entries, the E shortcut, and its switch under Settings → Features are gone, along with its saved drawings and their sync. This also makes the app smaller to download and install.
### \`v0.23.3-beta\` (2026-10-10) — Refactored Projects (2/2)
- Changed: Projects now opens as a workspace. On desktop, a rail shows each project's icon, open tasks, progress, and next deadline or overdue count beside the task list. On a phone, you start with project tiles and open a project to see its tasks. The sideways-scrolling tabs are gone.
- Added: A deadline runway shows the next 14 days (7 on small screens), with overdue tasks pinned at the start. Tap a day to see its tasks. Tasks are grouped as Overdue, Today, Tomorrow, This week, Later, and No date; completed and trashed tasks stay folded at the bottom.
- Added: Quick add understands dates, times, tags, projects, priorities, and time estimates in plain text. For example, "Essay draft by Friday 5pm #uni @University !high ~2h" fills them in as you type. You can dismiss recognized parts to keep them as text, use quotes to keep a phrase literal, and open examples of every supported pattern from the sparkle button.
- Added: Subtasks sit under their parent with a completion count. Each has its own deadline, completion, and focus, follows its parent to another project, and moves to and from Trash with it.
- Added: Task notes support bold, italic, lists, checklists, and links. Paste or drop images into notes, or attach files up to 25 MB. Attachments stay on this device; manual backups include them, while automatic backups do not.
- Added: Choose a searchable icon for each project. Icons appear in project tiles, the rail, task rows, and the project picker, and are included in sync and backups.
- Added: Delete active or archived projects from the project options menu, with confirmation. Deleting a project permanently removes its tasks, subtasks, and attachments while keeping recorded focus sessions.
- Improved: The task detail panel is wider.
### \`v0.23.4-beta\` (2026-10-10) — Notes System
- Added: Notes. A new page in the Sidebar (O key, or "Notes" in the command palette) for writing and organizing your notes. Your pages are listed on the left and the open page fills the right. Everything is saved on your device as you type, works offline, and syncs across your devices when you're signed in.
- Added: Pages nest inside each other as deeply as you like. Drag a page in the list to put it before, after, or inside another page. On touch screens, or if you'd rather not drag, use Move to…, Move up, and Move down from the page menu. Folders remember whether they're open, and opening a page expands the pages above it.
- Added: Every page can have its own icon, picked from the same searchable icon library as projects. Icons appear in the page list, the page header, the breadcrumb above the title, subpage links, and the command palette.
- Added: The editor has headings, bold, italic, underline, strikethrough, inline code, highlight, links, text alignment, subscript and superscript, bulleted and numbered lists, checklists (which can nest), quotes, and dividers. Select text to open a formatting bar. Markdown shortcuts work as you type: #, -, 1., >, [ ], \`\`\`, and ---. Automatic typography (smart quotes, dashes) is on, but it never turns ^2 into ² or 1/2 into ½, so equations you type stay exact.
- Added: Type "/" to insert a block: text, headings, lists, checklist, quote, divider, callout, toggle, code block, table, image, math equation, inline equation, or a 2, 3, or 4 column layout. Arrow keys and Enter pick an item, and typing filters the list.
- Added: Columns put blocks side by side. Add, remove, or undo columns from the toolbar that appears while you're inside them; removing a column moves its content into the next one. On a phone, columns stack.
- Added: Tables, with a header row, resizable columns, and controls to add or remove rows and columns, merge or split cells, and turn header rows or columns on and off. Wide tables scroll inside the page.
- Added: Code blocks with syntax highlighting in the colours of your current theme. Pick the language and copy the code from the block, and Tab indents.
- Added: Images. Paste, drop, or insert them with /image, then resize them by dragging the edge and align them left, centre, or right. Large images are shrunk to fit sync limits, so your images reach your other devices too.
- Added: Math equations, written in LaTeX. A display equation sits centred on its own line: insert one with /math, or type $$ and a space at the start of a line. An inline equation sits inside a sentence: type it between single dollar signs (like $x^2$), choose "Inline equation" from the / menu, or press Ctrl + Shift + M (⌘ + Shift + M on Mac), which also turns selected text into an equation. Both show a live preview while you write, and a mistake shows what went wrong instead of breaking the page. Click an equation to edit it. Equations are drawn on your device, so they work offline, and they're included in PDF exports. A dollar sign followed by a space stays text, so prices like "$5 and $10" are left alone.
- Added: Tables, columns, and callouts get a small floating toolbar while you're working inside them. It floats over the page instead of pushing your writing down, and every button names its action when you hover over it. Every menu in the editor, like the block type, text alignment, and code language, uses the app's own themed menus.
- Added: Callouts in four styles (note, tip, warning, danger) and toggles that fold their content away and stay open or closed as you left them.
- Added: Export any page to PDF from the page toolbar or the page menu. It opens your browser's print dialog with a clean, light layout, so choose "Save as PDF". The export includes the page icon and title, images, equations, highlighted code, side-by-side columns, and toggles printed open. It works offline.
- Added: Search your pages by title from the top of the page list. Each result shows where the page sits.
- Added: Trash. Deleted pages, along with their subpages, go to Trash with an Undo, and you can open them there to read. Restore them or delete them for good, one at a time or with Empty trash. A restored page whose parent is still in Trash returns to the top level.
- Added: Keyboard support in the page list: arrow keys to move, expand, and collapse; Enter to open; F2 to rename; Delete to move to Trash. Ctrl + \\ (⌘ + \\ on Mac) shows or hides the page list, Ctrl + S saves right away, and Ctrl + K adds a link.
- Added: Notes can be turned off under Settings → Features.
- Improved: Your last keystrokes are kept even if the tab closes or reloads before a save finishes. They're restored the next time you open the page.
- Improved: Moving between pages, creating subpages, and exporting PDFs work without a connection once Notes has loaded.
- Changed: Manual backups now include your pages, their icons and Trash, and their images. Automatic backups leave images out to stay small. Restoring a backup that has no images keeps the ones already on your device.
- Changed: Notes from the earlier notes feature open in the new editor as they were.
### \`v0.23.5-beta\` (2026-10-18) — Notes Shortcut Fix
- Fixed: Ctrl + B (⌘ + B on Mac) toggles bold in notes without also toggling the Sidebar. The Sidebar shortcut now stays inactive while typing in editable fields and respects shortcuts already handled by the editor.
***

## \`v0.22.0-beta\` (2026-09-08) — Interface, Rebuilt
- Changed: The Sidebar, Top Bar, Home, and Focus pages were rebuilt around one visual language — layered surfaces, rounded wells, and a single button style per surface — replacing the mix of hairline borders, square notches, and competing button variants.
- Changed: Sidebar navigation is now split into pinned and secondary. Home, Focus, Calendar, and Projects stay on screen; Focus Table, AI Chat, Excalidraw, Rewards, and Changelog live under "More", which remembers how you left it and opens itself when the page you are on is inside it.
- Changed: The sidebar profile is a card rather than a header strip, and the active page is marked with a soft tinted pill and a rounded indicator bar instead of a square left notch.
- Improved: Sidebar keyboard hints now fade in on hover instead of sitting on every row, and the active page is highlighted on project detail pages too, not just the project list.
- Changed: The Top Bar's four utility buttons (sync, quick message, notepad, data) are grouped into one tray instead of four separate outlined boxes, and the bar is now sticky with a blurred background.
- Changed: Reward points are shown as a round mono pill; a negative balance now reads as a soft red fill rather than a red outline.
- Changed: The Home page is split into two zones with a labelled seam — "now" (today's focus and what is due) above, "review" (trend, tags, heatmap) below. Previously both were interleaved with no lead element.
- Added: Today's focus time is now the headline number on Home, compared against your 7-day average, with 7-day and 30-day totals beneath it carrying their own change against the previous period.
- Added: "Where the time went" panel on Home — a per-tag breakdown of the last 7 days, drawn in each tag's own colour, with untagged sessions counted.
- Changed: Tag creation and deletion moved from the Home page body into a "Manage tags" popover attached to the tag breakdown.
- Fixed: The Home greeting claimed to show your week while the numbers below covered 24 hours, 7 days, and 30 days.
- Changed: The Focus Activity heatmap no longer draws its own card and title inside the page's card. Its summary is now a row of chips (total, active days, best day, streak) and the year stepper matches the rest of the app.
- Improved: Empty days in the heatmap sit on the surface colour instead of a faint tint that read as noise, today's cell is ringed so you can find yourself in the grid, and an empty year says so.
- Changed: The Focus page is now a single screen — the timer ring centred, the control dock along the bottom edge — with recent sessions one scroll below.
- Added: A progress ring around the timer. Pomodoro fills toward the end of the current phase; standard fills toward your session goal, or sweeps once per hour when no goal is set.
- Added: Session goals for the standard timer. Pick 25, 45, 60, 90, 120 minutes or set your own. Passing the goal does not stop the timer — the ring changes colour, reports how far past you are, and keeps going.
- Added: Focus and break now have distinct colours across the ring, the phase label, and the glow behind it, so the current phase reads without checking the text.
- Changed: The control dock is full width with three groups — mode on the left, session controls centred, tools on the right — separated by hairlines. Every control shares one height, radius, and type size; only start/pause is filled.
- Changed: The mode toggle moved into the dock, next to the timer it governs, from the separate bar it used to sit in below the stage. Picture-in-Picture came out of the stage corner it was hiding in.
- Changed: The session log on the Focus page now shows the five most recent sessions with a link to the Focus Table, and fades back while a session is running.
- Changed: The YouTube player is a slim bar rather than a card with a title and a full-width video. Audio-only by default, with the video expandable on demand.
- Changed: Pomodoro settings are now presets plus two duration steppers and a bar showing what one cycle looks like. The timer-mode selector was removed from the dialog — mode is set in the dock.
- Added: New \`useFocusGoal\` store, persisting your session goal locally.
- Fixed: Custom AI endpoints could never actually be used. The settings dialog only wrote the old Groq and Google key fields, and the chat request never carried a base URL, so an OpenAI-compatible endpoint was unreachable no matter what you entered.
- Added: AI Settings now takes any OpenAI-compatible endpoint directly — presets for Groq, OpenAI, OpenRouter, Google, and Ollama, a base URL field, and an API key that is optional for local endpoints.
- Added: "Fetch models" in AI Settings pulls the model list from your endpoint and makes it searchable, replacing the hardcoded list the dropdown used to show regardless of which endpoint you were on.
- Security: Removed debug logging that printed your API key to the browser console on every AI page render, along with the request log in the chat route.
- Changed: The AI Chat page was rebuilt on the AI SDK directly, dropping the assistant-ui layer that stood between the thread and its own state.
- Added: The assistant can now read your data on demand instead of being handed a fixed block of it — focus totals, tag breakdowns, individual sessions, projects, due issues, and timer state. Every one of these runs in your browser against local data; nothing is uploaded to answer a question.
- Added: The assistant can act, with your approval. Starting or pausing the timer, logging a missed session, creating or closing an issue, sending a webhook message, and saving to the notepad each appear as a card describing exactly what will happen. Nothing runs until you approve it, and dismissing tells the model not to retry.
- Added: Per-chat context picker in the composer. Choose what is attached — profile, timer, last 7 days, last 30 days, tags, projects, points — each showing its own token cost, with sources that hold no data disabled. Replaces the single global on/off toggle.
- Added: Prompt shortcuts on an empty thread: review my week, where did my time go, plan tomorrow, am I slipping.
- Added: Stop a running reply, regenerate the last one, or edit an earlier message and send it again from that point.
- Added: Conversations name themselves from the first exchange instead of being cut off at 60 characters, via a new \`/api/title\` route.
- Added: Chat history now has search, pinning, renaming, and grouping by date.
- Added: Each reply is tagged with the model that wrote it, and any message can be copied.
- Fixed: A chat could stop dead after a tool ran, showing the tool chip and no answer, because tool results were never sent back to the model.
- Fixed: An infinite resubmit loop after tool calls that ended in "Maximum update depth exceeded". Continuation now happens at most once per reply and is capped per message, so a model that keeps asking for the same data has to answer instead.
- Fixed: Long lists (models, chats, tags, context sources) squashed their rows to fit instead of scrolling, clipping the text in half.
### \`v0.22.1-beta\` (2026-09-15)
- Improved: The Top Bar now follows a compact Android app-bar rhythm with a stable title and balance row, a separate command shelf, safe-area spacing, larger touch targets, and responsive utility controls.
- Fixed: The Top Bar mini timer no longer stretches across all available mobile space; it stays content-sized while preserving every timer action.
- Fixed: Top Bar utility buttons now remain icon-only at every viewport size, preventing the Quick Message, Notepad, and BITF Data controls from overlapping.
- Improved: The changelog page now presents releases in a structured version timeline with a featured latest release, category-grouped entries, and a compact archive instead of one long markdown list.
- Added: A reusable mobile drawer shell with safe-area padding, scroll containment, a persistent drag handle and header, plus an automatic desktop dialog fallback for shared modal flows.
- Changed: Timer options now open as a bottom drawer on mobile, with touch-friendly mode controls, tag selection, reset, and Focus page navigation; larger screens retain the anchored popover.
- Changed: Reward point management is now one mobile drawer that moves between Manage points, Throw away, and Loan views instead of stacking a dropdown and separate dialogs.
- Changed: Quick messages and BIT Focus backup actions (export, import, and webhook upload) now open as mobile drawers while retaining desktop dropdown menus.
- Changed: Home's Manage tags control now opens a mobile drawer with larger form fields, tag rows, and delete targets.
- Changed: Pomodoro settings, session goals, the Focus tag selector, Focus history, manual session entry, and focus-session editing now use bottom drawers on mobile and conventional dialogs or popovers on desktop.
- Improved: Focus History period controls now fit narrow screens without horizontal overflow.
- Improved: The mobile Sidebar now uses viewport-aware width and height, Android-style rounded outer corners, a dedicated header row with a close control above the profile card, safe-area insets, contained scrolling, and mobile-sized navigation targets.
- Fixed: Choosing the current or a new destination from the mobile Sidebar now closes the navigation drawer immediately.
- Improved: Sidebar profile settings, theme selection, account connection, and keyboard shortcuts now use the shared mobile drawer pattern; profile fields and account actions have touch-friendly sizing.
- Improved: The Sidebar ambience mixer now provides larger track, playback, and volume targets with a taller contained mobile scroll region.
- Fixed: Ambience rows no longer compress and overlap inside the desktop Sidebar; each sound keeps its original row height and scrolls normally.
### \`v0.22.2-beta\` (2026-09-29)
- Fixed: The Notepad opened inside the Top Bar instead of over the page. The bar's blurred background made it the anchor for the window, so the notepad was cut off, mispositioned, and picked up the Top Bar's button styles. It now opens above everything else.
- Fixed: The Notepad background was see-through, leaving notes hard to read over whatever sat behind them. The window is now a solid surface, and the writing area is a soft well with full-contrast text in every theme.
- Fixed: Typing "=" on a phone keyboard never solved the line. On-screen keyboards do not report which key was pressed, so the check now looks at what was typed instead of which key fired.
- Fixed: Solving a line no longer throws the cursor to the end of the notepad; it lands after the answer on the line you were writing.
- Improved: On phones the Notepad is a full-screen sheet that shrinks above the on-screen keyboard, respects the status bar and gesture areas, stops the page behind it from scrolling, and waits for a tap before bringing up the keyboard.
- Added: A "Solve" button on mobile, since phones have no Ctrl + Enter.
- Changed: Clearing the Notepad now takes a second press within three seconds, so a stray tap cannot wipe your notes.
- Improved: The desktop Notepad can be dragged by mouse, pen, or touch, stays inside the window when dragged or when the browser is resized, and shrinks to fit small screens. A position saved on a larger display no longer leaves it off screen.
- Improved: Escape closes the Notepad and returns focus to its Top Bar button, which is highlighted while the notepad is open. The header shows the Alt + N shortcut and the footer shows a line count.
- Fixed: Ending a Pomodoro focus block in its last minute saved nothing. Stopping at 24:30 of a 25-minute block threw away all 24 and a half minutes. Any focus block of a minute or more is now saved.
- Fixed: Completing a Pomodoro early recorded the time left instead of the time focused, and then showed 0:00 on the clock.
- Fixed: Saving a session, awarding points, and sending the webhook ran inside the timer's state update, which React may run twice. They now happen once, after the timer changes.
- Fixed: The webhook announced "Focus Session Completed" for sessions under a minute, which are never saved. Only saved sessions are announced now.
- Fixed: A Pomodoro focus block that ended while no tag was set was not saved. It is now saved under "Focus", like a standard session.
- Fixed: A Pomodoro block that ended in a background tab could be saved as longer than it was. It now ends at the moment the time ran out.
- Fixed: Clicking the timer mode that was already selected reset a paused timer without saving it.
- Fixed: Sessions are now listed by when they started, so a session added or edited by hand appears in the right place instead of at the top.
- Fixed: Re-tagging several sessions at once is now all-or-nothing. A failure part way through used to leave some sessions re-tagged and others not.
- Added: Long breaks. After a set number of focus blocks (4 by default, 2 to 8), the break is a long one (15 minutes by default). Presets set a matching long break.
- Added: A cycle counter under the timer. One dot per focus block shows how far you are into the cycle, with a 2/4 count beside it. The Top Bar timer shows the count too, and Pomodoro settings can restart the cycle.
- Added: "5 min" button in the Focus dock that adds five minutes to the current focus block or break. Press it again to add more.
- Added: "Start breaks automatically" and "Start the next focus block automatically" in Pomodoro settings. Both are off by default.
- Added: "Keep timer running after reload" in settings. When it's on, a running timer keeps counting after a reload or a closed tab. It's off by default, so the timer still pauses unless you turn it on.
- Added: "Notify when a phase ends" in settings. When a Pomodoro phase ends in a background tab, the app shows a system notification. Your browser asks for permission the first time you turn it on.
- Added: "Automatic backup" in settings. While the app is open, it downloads a backup file once every 24 hours and shows a notification when it does. The setting shows when the last backup ran.
- Added: Undo after deleting sessions or re-tagging them. The notification that follows has an Undo button, and undo restores the sessions exactly as they were, including for sync.
- Changed: During a break the Focus dock's Reset button reads "Skip", and it is there even before the break starts.
- Added: BIT Focus is now installable as an app, with its own icon, and opens without a connection. Every main page is saved on install, so pages you haven't visited yet also work offline.
- Added: An "Offline" chip next to the page title while you have no connection. Everything saved on your device keeps working, and sync, AI Chat, and webhooks resume when you reconnect.
- Changed: The app now shows notifications in one place, so they also appear on pages that had none before, such as the Focus Table.
- Fixed: Paused time was saved as focus time. A session paused for an hour showed on the Calendar and in your stats as an hour longer than you worked. A pause of 5 minutes or more now ends one saved session and starts the next, so the Calendar shows when you actually focused. Pauses under 5 minutes stay inside the session. The timer, points, and the completion message still count the session as a whole.
- Fixed: Stopping a timer that had been paused for a while no longer adds the paused time to the end of the session.
- Fixed: Pages opened slowly or not at all while a timer was running. The timer's once-a-second update kept interrupting page changes; it now waits its turn behind them.
- Changed: Moving between pages from the Sidebar no longer pauses and restarts the timer behind the scenes.
***

## \`v0.21.0-beta\` (2026-08-21) — Sync, Rebuilt
- Changed: Sync now works one item at a time instead of shipping your entire database as a single file. Two devices that change different things both keep their changes.
- Removed: The conflict dialog. There is nothing left for it to ask — a session logged on your laptop and a note written on your phone are no longer a conflict, and you are never asked to sacrifice one version of your data to keep another.
- Fixed: Data loss when two devices had both made changes. Every item now carries a causal timestamp, and the server refuses any write that would overwrite something newer.
- Fixed: A running timer no longer blocks syncing. Timer state used to be sent to the cloud on a loop, which reset the upload timer every second and reloaded every other open device every minute.
- Fixed: Live timer position, phase, and mode now stay on the device they belong to, so a timer running on one device no longer resets a timer running on another.
- Fixed: Deleting a saved tag, an ambience setting, or a notepad entry now syncs. Deletions were previously invisible to sync and came back on the next download.
- Fixed: Rewards, discounts, and settings are now counted when deciding whether a device holds data worth keeping. A device holding only those used to be treated as empty and silently overwritten.
- Fixed: "Delete the cloud copy" now stays deleted instead of re-uploading everything within the minute.
- Fixed: Signing out and back in no longer triggers a conflict prompt on a device whose data never changed.
- Fixed: Items are no longer matched by their local row number, which meant different things on different devices and could attach a milestone to the wrong project.
- Improved: Remote changes now appear in place. The app no longer reloads the page after downloading.
- Improved: Going offline is shown as offline, not as a failure. Changes are tracked while disconnected and sent when you return.
- Improved: Failures retry with a backoff instead of getting stuck, and one oversized drawing no longer blocks everything else from syncing.
- Improved: The account page now shows how many changes are waiting, and reports any item the server would not accept rather than dropping it quietly.
- Changed: "Upload this device" and "Download from cloud" are replaced by "Re-check everything", which compares both sides and keeps the newer version of each item without deleting anything.
- Added: Signing in on a new device now checks your account for existing data first and restores it, instead of asking for your name, birthday, currency, and tags a second time. Onboarding disappears on its own once your profile arrives.
- Added: The account step in onboarding now lists what it actually restored — sessions, projects, tags, settings — rather than claiming a restore happened without checking.
- Fixed: Onboarding can no longer be completed while a restore is still running, which previously let blank answers overwrite the profile that was arriving.
- Added: A one-time local backup of everything on this device, taken before the migration and downloadable from the account page.
- Security: AI provider API keys no longer sync. They stay on the device they were entered on.
- Added: New \`focus_records\` collection and a rewritten \`lib/sync/\` engine, replacing \`lib/SyncManager.ts\`.
### \`v0.21.1 (LTS)\` (2026-08-31) — Calendar, Rebuilt
- Changed: The Calendar page has been rebuilt from the ground up to read like a real calendar — a fixed toolbar, a persistent side panel, and a grid that scrolls on its own instead of stretching the whole page.
- Fixed: Every line on the calendar — the hour rules, the day dividers, the grid outline — was drawn in a hardcoded grey that ignored your theme. All of it now follows the active theme, so the grid finally looks right on Dark, AMOLED, Amethyst, Nord, and the rest.
- Added: A mini month calendar in the side panel. It highlights the period you are looking at, marks today, and jumps the grid to any date you click.
- Added: The current time is now marked with a red line across today's column, so you can see where you are in the day at a glance.
- Added: The calendar opens scrolled to an hour before now instead of at midnight.
- Added: Day headers now show the weekday above the date, with today circled. Click a header to open that day.
- Added: Keyboard shortcuts on the Calendar — \`D\`, \`W\`, \`M\` to switch views, \`T\` for today, and arrow keys to move between periods.
- Added: A per-tag breakdown in the side panel showing where your time went across the period you are viewing.
- Improved: Hour labels now sit on their hour line and read as \`9 AM\`, matching how the grid is actually divided.
- Improved: The zoom control now changes how tall each hour is rather than how tall the page is, so switching between compact and expanded no longer moves everything off-screen.
- Improved: Month view now opens a proper popover when a day holds more events than fit, instead of clipping them.
- Improved: The period title reads \`August 2026\` in week view instead of a date range.
- Improved: The side panel collapses into a menu on mobile, and the calendar keeps a visible focus outline for keyboard use.
- Fixed: Hover tooltip text in the Focus History pie chart now follows the active theme instead of always appearing in black.
***

## \`v0.20.0-beta\` (2026-07-30) — QoL Updates Batch 2
- Added: Project card version numbers are now clickable, with a dedicated dialog for manual SemVer entry or quick major, minor, and patch increments.
- Improved: Reworked every existing theme into a calmer, ADHD-friendly pastel-inspired palette while keeping all theme names unchanged.
- Improved: Light themes now use softly tinted paper-like backgrounds, comfortable ink colors, and clearer surface hierarchy instead of stark white and high-contrast neutrals.
- Improved: Dark, Amethyst, Amethyst+, Blue Night, AMOLED, Evergreen, Nord, and Ember now use cleaner smoky backgrounds, distinct card and sidebar layers, and gentle pastel accents.
- Improved: Theme colors now share a consistent semantic comfort system for backgrounds, surfaces, text, muted states, borders, focus rings, destructive actions, sidebars, and charts.
- Improved: Theme picker swatches now accurately preview the refreshed palettes.
- Fixed: Scrollbars now follow the active theme instead of showing harsh hardcoded light and dark colors.
### \`v0.20.1 (LTS)\` (2026-08-11)
- Added: Expanded the Ambience Mixer from 8 to 18 sounds with new air conditioner, rain, water, forest, jungle, airplane, and subway soundscapes from the Google Sound Library.
- Improved: Added suitable icons for every new ambience and reordered the collection so popular focus sounds are easier to find.
- Added: "Pi Chart" view in Focus Graph, toggleable with the existing bar chart, for a more compact and visually appealing overview of focus time distribution across tags.
### \`v0.20.2-beta\` (2026-08-12)
- Added: Global pause/play control in the Ambience Mixer header for pausing or resuming every selected sound at once without changing individual selections or volumes.
***

## \`v0.19.0-beta\` (2026-07-24) — Accounts & Cross-Device Sync
- Added: Optional accounts. BIT Focus stays local-first — every feature works signed out, and connecting an account is entirely opt-in.
- Added: Sign in with Google (soon), Discord, or GitHub. There is no email/password path; providers are read live from the server, so a button only appears for a provider that actually works.
- Added: Full two-way sync of everything — focus sessions, tags, projects, milestones, issues, rewards, discounts, notes, drawings, AI chats, timeblocks, and settings.
- Added: New \`/account\` page with the sync ledger (last sync, revision, last writing device, pending changes), manual upload/download, a background-sync toggle, and account removal.
- Added: Account section at the top of the Profile dropdown, showing who is connected, whether data is current, and a "Sync now" button.
- Added: Account step in Onboarding — sign in on a fresh device and your existing data is restored before you fill anything in.
- Added: Sync indicator in the Top Bar that shows sync state at a glance and syncs on click.
- Added: "Sync rail" indicator — a device↔cloud link whose travelling marker moves right when uploading and left when downloading, and visibly breaks when the two ends disagree.
- Added: Conflict resolution dialog. When this device and the cloud both changed, sync stops and asks, comparing what each version holds (sessions, projects, notes, timeblocks, drawings, chats, size) instead of silently overwriting one.
- Added: Auto-sync triggers — 4s after your last change, a 60s heartbeat, instantly when another device writes (realtime), when the tab regains focus, and on page close.
- Added: New \`lib/pocketbase.ts\`, \`lib/SyncManager.ts\`, \`hooks/useAuth.ts\`, and \`hooks/useSync.ts\`.
- Added: Calendar timeblocks are now included in export, import, and sync — they were previously missing from \`.bitf.json\` backups.
- Fixed: Importing a \`.bitf.json\` backup no longer signs you out; session and sync keys are preserved across a restore.
- Security: Session tokens are never written into exports or cloud snapshots. All collections are owner-scoped, so an account can only ever read and write its own data.
### \`v0.19.1-beta\` (2026-07-28) — Responsive Top Bar & AI Chat
- Improved: Redesigned the Top Bar for mobile with a two-row layout that keeps the page title, reward points, timer, sync status, and utility actions accessible without horizontal overflow.
- Improved: Top Bar utility labels now collapse responsively at narrower widths and expand again on wide screens, without hydration-driven layout shifts.
- Improved: The mini timer compresses gracefully on small devices while retaining its primary controls and full timer options.
- Improved: AI Chat now uses a full-width single-pane layout on mobile and tablet, with conversation history moved into an on-demand slide-out drawer.
- Added: A compact mobile AI Chat toolbar for opening conversation history, starting a new chat, and accessing AI settings.
- Improved: AI Chat message bubbles, loading states, Markdown tables, code blocks, long text, model selection, context controls, and composer spacing now adapt to narrow screens.
- Improved: The AI Settings dialog now respects mobile viewport height, uses tighter small-screen spacing, and safely scrolls oversized focus-context previews.
- Fixed: AI Chat height now follows the available application frame instead of assuming the Top Bar is always 56px tall.
***

## \`v0.18.0-beta\` (2026-06-02) — QoL Updates, Shortcuts, and Onboarding
- Added: Custom Fira Code font to the Notepad feature.
- Added: Support for coding ligatures (e.g. rendering \`->\` as a single right arrow glyph, \`=>\` as a double-line right arrow, etc.) to enhance readability of equations and notes.
### \`v0.18.1-beta\` (2026-06-24)
- Added: Ambience Mixer in the Sidebar, allowing for customizable background sounds during focus sessions.
- Fixed: "NULL" text appearing when no name is selected.
- Fixed: "0y 0m 0d" text appearing when no age is selected.
- Fixed: "Send status updates" Checkbox is now disabled when Webhook URL is empty.
- Fixed: Name is now an optional field when saving details.
- Fixed: Date of Birth fields are now optional, provided if any one of them is filled, the others must be filled as well.
### \`v0.18.2 (LTS)\` (2026-06-25)
- Added: First-run Onboarding flow that introduces the app and collects your name, date of birth, starter tags, and webhook notifications, gated behind a new \`AppShell\` component until a profile exists.
- Added: Theme picker step in Onboarding that applies the selected theme live across the whole app.
- Added: A "focus dial" progress ring and feature highlights to the Onboarding, themed entirely from design tokens so it reads correctly across every theme.
- Added: Privacy note on the Onboarding details step clarifying that data stays in your browser and is never sent anywhere.
- Added: Reusable \`CurrencySelect\` component built on the shadcn/Radix Select.
- Fixed: Replaced the buggy native currency dropdown in Onboarding and the Edit Details popup with the new \`CurrencySelect\`.
- Added: \`ColorPicker\` component, replacing manual hex code entry when creating a new tag.
- Added: Mini timer in the Top Bar to start, pause, and reset focus/Pomodoro sessions from any page, fully synced with the Focus page via the shared timer state.
- Removed: The duplicate timer block from the Sidebar footer, now that the Top Bar mini timer covers it.
- Fixed: Document title timer now keeps the hour component past 60 minutes (e.g. 1h40m no longer displays as \`40:00\`).
- Improved: Focus page timer and Top Bar mini timer now display \`HH:MM:SS\` once a session passes an hour, via a shared \`formatClock\` helper.
### \`v0.18.3-beta\` (2026-07-03)
- Added: Centralized \`ThemeManager.ts\` for managing supported themes.
- Removed: Old theme management code scattered across multiple files.
- Added: \`isDarkTheme()\` function for conditional styling based on the current theme.
### \`v0.18.4 (LTS)\` (2026-07-05)
- Added: 5 new themes: Evergreen, Rosé, Parchment, Nord, and Ember.
- Added "+ Manual" button on Focus page, for manually adding previously missed/untracked focus sessions.
### \`v0.18.5-beta\` (2026-07-05)
- Fixed: The "Ambience" card now uses the custom scrollbar instead of default one.
- Fixed: The points button in top right is now designed the same as rest of the buttons, with "pts" removed in place of a Coins icon.
### \`v0.18.6 (LTS)\` (2026-07-05)
- Added: Feature Toggler, ability to turn features ON or OFF, this hides the respective pages from sidebar.
### \`v0.18.7-beta\` (2026-07-05)
- Fixed: Saving the toggled feature states.
### \`v0.18.8 (LTS)\` (2026-07-05)
- Added: Global Shortcuts.
- Added: New \`useShortcuts()\` hook.
- Added: \`<Kbd />\` component.
- Added: Shortcuts viewer popup. It can be opened via a button.
### \`v0.18.9-beta\` (2026-07-05)
- Added: Alt+N keyboard shortcut to toggle the Notepad view (supports toggling off while typing).
- Added: Auto-focus and selection placement at the end of text when Notepad opens.
- Added: Keycap indicators (<Kbd />) next to sidebar navigation links when the sidebar is expanded.
- Improved: Redesigned the Keyboard Shortcuts help dialog into a balanced two-column grid layout for better visual presentation and premium aesthetics.
### \`v0.18.10 (LTS)\` (2026-07-05)
- Changed: AI Chat navigation keyboard shortcut from A to G.
### \`v0.18.11-beta\` (2026-07-16)
- Changed: Reward points now display divided by 100 (e.g. 1029 → 10.29) across the entire Rewards page and TopBar dialogs — balance header, item card costs, purchase confirmation breakdown, throw-away dialog, and loan dialog.
- Added: Qwen 3.6 27B AI model to Groq provider.
- Removed: Deprecated Llama models and Qwen 3 32B from Groq provider.
### \`v0.18.12 (LTS)\` (2026-07-16)
- Added: Focus Table page for browsing, filtering, sorting, paginating, bulk editing, deleting, and CSV export of focus sessions, accessible from the sidebar and the \`T\` shortcut.
***

## \`0.17.0-beta\` (2026-04-22) — AI Chat
- Added a new AI Chat tab, with support for multiple models from Groq and Google.
- Added a new \`lib/ai-models.ts\` file that contains the available AI models and their information.
- Added a new \`useAIChat\` hook that handles the state and logic for the AI Chat page.
- Added a new /api/chat route that handles the chat requests and responses.
- An add context button, which sends the following data alongside your API request: Your name, age, last 14 days of focus data, your focus points, total time focused in last 1, 7, and 30 days, and current focus state.
- When context button is checked, it also shows the estimated token usage for the context data.

### \`v0.17.1-beta\` (2026-05-20) — Webhook Toggle & Enhanced Timer Messages
- Added: "Send status updates" toggle in Webhook URL configuration, allowing users to enable/disable automated Discord webhook notifications for timer events while keeping Quick Messages and save state uploads functional.
- Improved: Re-structured timer-related Discord webhook notifications (start and completion events) into a clean, modern multi-line format with clear emoji icons and bold labels for better readability.

### \`v0.17.2 (LTS)\` (2026-05-20) — Calendar Timeblocking
- Added: Calendar Timeblocking — drag any empty area in Day or Week view to plan a time block and assign it to a tag.
- Added: Timeblocks render as a full-width dotted layer underneath actual focus sessions, making it easy to compare planned vs. actual time.
- Added: Drag-to-move and resize support for timeblocks via react-big-calendar DnD addon.
- Added: Click a timeblock to edit its tag or delete it via a mini popup.
- Added: Timeblocks persisted to IndexedDB (DB version 11, new \`timeblocks\` table) via new \`useTimeblocks\` Zustand store.
- Added: "Show planned" toggle in the Calendar sidebar to hide/show all timeblocks.
- Fixed: Hydration mismatch on Calendar page caused by \`useTheme\` returning \`undefined\` during SSR.
- Added: Zoom levels on calendar page.
***

## \`v0.16.0 (LTS)\` (2026-04-01) — Excalidraw & UI Redesign
- Added a new Excalidraw tab.
- Added Excalidraw data in SaveManager.
- Added Saved Drawings section in Excalidraw tab, with the ability to save/load drawings.
- Redesigned App Sidebar.
- Redesigned Top Bar.
- Redesigned Home Page.
- Redesigned Focus Page.
- Redesigned Rewards Page.
- Improved Sidebar layout.
- Improved Rewards Page layout.
- Fixed Focus Trend chart to use theme-aware colors (\`var(--chart-1)\`) instead of hardcoded black.
- Fixed chart tooltip styling to display correctly across all themes.
- Resolved Excalidraw save/load issues.
- Fixed build errors.
### \`v0.16.1\` (2026-04-22)
- Redesigned Projects page.
- Redesigned Project Details page.
- Add "Caveman" mode local skill.
- Fix: PIP Contents are buggy.
- Removed DESIGN_UPDATE_PLAN.md file.
### \`v0.16.2 (LTS)\` (2026-04-22)
- Fix Pomodoro Settings popup.
- Fix Calendar scroll.
- Fix red line in Calendar.
***

## \`v0.15.0-beta\` (2026-02-01)
- Fix: "Edit Focus Session" now respects start time.
- Add: Calendar Page, this showcases a rough estimate of where you spent your time, in a calendar view.
### \`v0.15.1-beta\` (2026-02-01)
- Fix: Calendar Page UI and styling.
- Improve: Calendar steps are now 30 minutes.
### \`v0.15.2 (LTS)\` (2026-02-01)
- Fix: Deployment Issues
### \`v0.15.3-beta\` (2026-02-01)
- Add: Clicking on Focus Item from Calendar opens it's Edit Modal.
- Add: Separate EditFocusSessionDialog component.
### \`v0.15.4 (LTS)\` (2026-02-01)
- Fix: Calendar Overlapping items
- Fix: Vertical Lines too bright on Calendar's dark mode
### \`v0.15.5\` (2026-02-04)
- Fix: Calendar shows focus sessions in "All Day" mode if they span more than 1 day (ie 11 PM - 3 AM next day) when grouped together.
***

## \`v0.14.0-beta\` (2026-01-09)
- Add: Focus Activity Heatmap on Home page with GitHub-style year view, navigation, dynamic intensity, and streak tracking.
- Improve: Tag selector now supports pressing Enter to save tag (no need to click Save button).
### \`v0.14.1-beta\` (2026-01-09)
- Add: Amethyst Overloaded Theme.
- Add: "Upload" button in BITF Data popup, which uploads directly to Discord Webhook.
### \`v0.14.2\` (2026-01-09)
- Add: Better handling for BITF Data upload.
### \`v0.14.3\` (2026-01-29)
- Add: Sound when Pomodoro/break ends.
### \`v0.14.4\` (2026-01-30)
- Improve: Notification sound is now louder, longer, and uses a repeating bell chime pattern for better audibility.
- Fix: Floating Notepad is now responsive for Mobile, now takes up the entire screen (suitable for smalelr screens).
### \`v0.14.5 (LTS)\` (2026-01-30)
- Add: YouTube Player in Focus page.
- This youtube player automatically stops when the sound is to be played, and resumes afterwards.
- It also stores the YouTube video ID in localStorage.
***

## \`v0.13.0-beta\` (2025-10-11)
- Remove: Sidebar Notepad
- Add: Floating Notepad, accessible from the new Notepad button in Top Bar.
### \`v0.13.1-beta\` (2025-10-11)
- Add: Quick Message button in Top Bar, to quickly send a Discord webhook message.
- Add: \`lib/quickMessages.ts\` that contains predefined messages.
- Improve: Projects page now shows Quick Links instead of Progress.
### \`v0.13.2 (LTS)\` (2025-10-11)
- Add: Yearly view in Focus Graph.
### \`v0.13.3-beta\` (2026-01-08)
- Fixed: Buggy PIP window style in Pomodoro mode.
- Fixed: Cleaned up PIP UI (removed progress bar and settings in Pomo mode).
- Fixed: Added dynamic window sizing for PIP (Standard: 220x130, Pomodoro: 280x170).
- Fixed: Dashboard focus cards not loading data on initial visit.
### \`v0.13.4-beta\` (2026-01-08)
- Improve: Focus Graph and its popup now fully follow the system theme.
- Fixed: Hardcoded light theme colors in Graph tooltips.
- Add: Rolling "12 Months" and "3 Years" views in Focus Graph.
- Improve: Reorganized and standardized Graph view selection buttons.
### \`v0.13.5-beta\` (2026-01-08)
- Add: Daily Average calculation in Focus Graph data table.
- Add: "Productive Days Only" option for accurate daily average calculation.
- Fixed: Inflated average calculations in aggregated views (Months/Years).
- Fixed: "focusSessions is not defined" error in Graph popup.
### \`v0.13.6-beta\` (2026-01-08)
- Security: Updated Next.js to v15.2.8.
***

## \`v0.12.0-beta\` (2025-09-12)
- New "Pomodoro Mode".
### \`v0.12.1-beta\` (2025-09-12)
- Improvements to new Pomodoro mode.
- Improved Pomodoro design to be consistent with website.
### \`v0.12.2\` (2025-09-12)
- Fixed: Pomodoro time not being counted.
- Fixed: Pomodoro implementation causing persistent issues.
- Fixed: Focus Reports are not being loaded properly.
- Fixed: Break-mode design.
- Fixed: Changing Pomodoro mode broke timer.
### \`v0.12.3 (LTS)\` (2025-09-12)
- Fixed: Document Title not updating with time.
***

## \`v0.11.0-beta\` (2025-08-11)
- New "Rewards" System.
- Each focus minute gives you 1 reward point, shown in TopBar.
- You can spend these in the new Rewards page.
- Inclusion of a Discount System for Rewards.
- Custom-items on Rewards.
- Features to Throw Away/Take Loan for Reward Points.
Note: This feature is not practical, it's just meant to game-ify your daily todos, and maybe just give you a push, have fun.
- New \`useRewards\` hook.
- DB Version 6.
- New \`rewards/page.tsx\` page.
### \`v0.11.1-beta\` (2025-08-12)
- Fixed: Removed Destructive Text from Delete buttons.
- Changed: BITF Data moved into a separate \`components/BITFdata.tsx\`.
- Changed: BITF Data button was moved from \`/focus\` page to \`TopBar.tsx\`.
- Changed: Changed EMOJI_OPTIONS being icons, more in-line with the App's design system.
### \`v0.11.2 (LTS)\` (2025-08-12)
- Fixed: Improved navigation speed on \`projects/page.tsx\` and \`projects/[id]/page.tsx\`.
- Fixed: Fixed missing Quick Links-related errors, adding support for older \`.bitf.json\` files (pre-\`v0.10.0-beta\`).
### \`v0.11.3-beta\` (2025-08-15)
- Fixed: Icon not showing at "Confirm Purchase" Popup.
### \`v0.11.4-beta\` (2025-09-05)
- Added: Notion icon support in Quick Links.
***
## \`v0.10.0-beta\` (2025-07-28)
### Added
- New pastel themes (\`pastel-blue\`, \`pastel-orange\`, and \`pastel-purple\`)
- New Home page design.
- "Overdue" Issues are now shown on Home page.
- Responsivity of Focus page.
- Responsivity of Projects and individual Project page.
### Fixed
- Fixed Home page's skeleton issues.
- Fixed Projects page's skeleton issues.
### \`v0.10.1-beta\` (2025-07-29)
- New: Notepad component in App Sidebar, \`useNotepad()\` hook.
- New: \`<KeyboardKey />\` UI component.
### \`v0.10.2 (LTS)\` (2025-07-29)
- Fixed: Transparent Toaster issues.
- New: Quick Links feature in Projects page.
- New: \`getIconFromLink()\` function.
### \`v0.10.3-beta\` (2025-08-15)
- Fixed: "Confirm Purchase" popup not showing icon.
***
## \`v0.9.0-alpha\` (2025-07-15)
### Added
- BIT-Focus: Projects. Core project management functionality.
- StatusBadge component.
- Changes to Database, etc.
### \`v0.9.1-alpha\` (2025-07-15)
- Fixed the issue where the total budget was not being displayed correctly.
- Tweaked the Projects UI.
- Added markdown support for project notes.
### \`v0.9.2-alpha\` (2025-07-15)
- Removed \`useTask.ts\` hook.
- Removed \`QuickTaskAdd.tsx\` component.
- Removed \`TaskView.tsx\` component.
### \`v0.9.3-alpha\` (2025-07-15)
- A closed milestone is now counted as 100% progress.
- Issues can now be edited.
- Milestones can now be edited.
### \`v0.9.4-alpha\` (2025-07-17)
- Fixed: The page re-renders upon any state change.
- Fixed: Edit Milestone dialog box doesn't stay open.
- Fixed: Webhook Label points to the name field.
- Fixed: Edit Issue crashes the website.
- Refactor: Milestones appear in a grid now.
- Refactor: Currency symbol replaces hardcoded Dollar icon.
- Refactor: Milestone information appears above the Progress bar, as compared to below.
- Refactor: Progress bar colors are now accent and accent-foreground.
- Removed: package-lock.json
### \`v0.9.5-alpha\` (2025-07-17)
- Refactor: Due Dates are now optional for Milestones and Issues.
- Refactor: Changed Dirham's symbol to \`Dh\` until the new symbol is unicode-supported.
- Added: A single \`getCurrencySymbol()\` function in \`utils.ts\`.
- Added: New \`formatDate()\` function in \`utils.ts\`, due dates now show up in a more readable format.
### \`v0.9.6-alpha\` (2025-07-18)
- Refactor: Changed icon for version.
- Refactor: Project's page budget also uses the currency symbol now, instead of dollar icon.
- Refactor: Issue sheet redesign, now looks much better.
### \`v0.9.7-alpha\` (2025-07-19)
- Fix: Issues Sheet is now scrollable.
- Fix: Project Notes Sheet is now scrollable.
- Feature: Upcoming Issues are now shown on Home page.
### \`v0.9.8-alpha\` (2025-07-20)
- Feature: Added \`SaveManager.exportJSON()\` and \`SaveManager.importJSON()\` functions.
- Feature: \`SaveManager\` now also import/exports the Projects, Milestones, and Issues.
- Research: Completed the test of \`BIT: DCP\` protocol for syncing data. (More soon).
### \`v0.9.9-alpha\` (2025-07-21)
- Feature: Projects page now separates the projects into categories.
### \`v0.9.10-alpha\` (2025-07-21)
- Feature: Added new Milestone status: Paid, it is also treated as closed.
- Feature: Added new Copy Earnings button to Projects page.
- Feature: New \`setClipboard()\` function in \`utils.ts\`.
***

## \`v0.8.0-alpha\` (2025-07-03)
### Added
- Implemented Todo functionality.
### Updates
- Updated \`useTasks.ts\`.
- Updated \`SaveManager.ts\` and \`db.ts\` for new todo functionality.
### Removed
- Removed deprecated \`tasks/page.tsx\`.
### \`v0.8.1-alpha\` (2025-07-03)
- Bumped \`package.json\` version.
- Better webhook messages support with the new Todo functionality.
### \`v0.8.2-alpha\` (2025-07-15)
- Removed Todo functionality.
- Removed all instances of UI related to Todo.
- Removed \`/todo\`.
***

## \`v0.7.0-alpha\` (2025-07-03)
### Documented
- Added detailed documentation (with help of AI).
- Refactored filenames (v0.6.4-alpha).
### Fixed
- Fixed bugs (Mentioned in v0.6.2-alpha and v0.6.3-alpha).
***

## \`v0.6.0-alpha\` (2025-05-30)
### Added
- Added \`SaveManager.ts\`.
- Added Import/Export functionality. The data is exported in a \`.bitf.json\` file extension.
### \`v0.6.1-alpha\` (2025-06-07)
- Bumped \`package.json\` version.
- Shifted to \`pnpm\`.
- Added a Todo button in top bar.
- Thus, added a simple functioning todo list, to keep track of tasks while you're focusing.
### \`v0.6.2-alpha\` (2025-06-29)
- Fixed the bug where, if you stopped the timer, refreshed, and ended it, it wouldn't count and just reset.
### \`v0.6.3-alpha\` (2025-06-30)
- Fixed the navigation block while timer is running.
### \`v0.6.4-alpha\` (2025-06-30)
- Documented more code.
- Removed \`lib/cn.ts\` since all definitions use the one in \`lib/utils.ts\`.
- Renamed files from kebab-case to camelCase/PascalCase.
***

## \`v0.5.0-alpha\` (2025-05-28)
### Added
- Mini PIP Player for timer.
- \`usePip()\` hook.
- \`usePipSpace()\` hook.
- \`PipTimer\` component for the mini window.
### \`v0.5.1-alpha\` (2025-05-28)
- Graph's Table shows saved tag color now.
***

## \`v0.4.0-alpha\` (2025-05-25)
### Added
- Implemented Saved Tags.
### Fixed
- Fixed border lines in Details graph.
- Fixed the Homepage time being in days instead of hours.
### \`v0.4.1-alpha\` (2025-05-25)
- Tag creation popup automatically closes after creating now.
### \`v0.4.2-alpha\` (2025-05-26)
- The correct tag color shows up in Graph now.
- The graph entires are now low-to-high, more pleasant to look at.

***

## \`v0.3.0-alpha\` (2025-05-18)
### Added
- \`calculateTime()\` function as a standard time difference calculator.
- \`formatTimeNew()\` that is compatible with \`TimeObject\`.
- \`durationFromSeconds()\` as helper function.
- \`reduceSessions()\` which reduces \`FocusSession[]\` into a \`TimeObject\` equivalent.
- Added 30 Days view in Detailed Graph, and Home Screen.
- Removed "Tasks" option from sidebar.
### Changed
- You need to focus for at least 1 minute before it being counted.
### Fixed
- Fixed Focus Time not being counted when you are paused.
- Fixed issues related to differences in time calculation in different parts.

### \`v0.3.1-alpha\` (2025-05-21)
- Added Discord & GitHub buttons to TopBar.

### \`v0.3.2-alpha\` (2025-05-24)
- Added Discord Webhook support.
- Sends a webhook call whenever timer starts/finishes.

### \`v0.3.3-alpha\` (2025-05-24)
- The document's title now shows live timer time, even when tab is inactive.

### \`v0.3.4-alpha\` (2025-05-24)
- Added Theming support.
- Also added Purple, Rose, and Amoled themes.

### \`v0.3.5-alpha\` (2025-05-24)
- Removed previous themes in favor of Amethyst and Blue Night.
- Updated AMOLED color.
***

## \`v0.2.0-alpha\` (2025-03-29)
### Added
- Added Favicon.
- Added Focus Summary on Home page.
- Added & Removed Notes feature, \`useNotes\` hook is still available.
### Changed
- Y-Axis in Graph shows Formatted Time instead of minutes.
- Formatted Time now shoes only non-zero values. (2m instead of 2m 0s)
- Returns 0s if time is less than 1 second.
### \`v0.2.1-alpha\` (2025-03-30)
- Added version number to sidebar footer.
- Added Skeletons in Home focus summary stats.
- Added Focus Mode in Sidebar Timer.
### \`v0.2.2-alpha\` (2025-04-07)
- Added page's title showing elapsed time.
- Fixed Toaster's time upon session end.
### \`v0.2.3-alpha\` (2025-04-07)
- Fixed Focus Mode's unnecessary updates that caused crashes.
- Diversified \`stringToHexColor()\` function to return more diversified colors.
- Fixed Graph showing Tags that do not have focused time the visible range.
### \`v0.2.4-alpha\` (2025-04-15)
- Added a Focus Summary table in Details view.
### \`v0.2.5-alpha\` (2025-04-22)
- Focus Summary now shows items in ascending order.
### \`v0.2.6-alpha\` (2025-05-11)
- Made the Detailed View scrollable, fixing issues with long Focus Summary tables.
- Fixed Focus Mode tag hovering issues.
***

## \`v0.1.0-alpha\` (2025-03-25)
### Fixed
- Fixed timer desyncing due to use of setInterval.
- Fixed the issue of the time being off by 1 second.
- Fixed age calculation logic.
### Added
- Added /changelog page.
- Added \`react-markdown\`.

`;

export default CHANGELOG;
