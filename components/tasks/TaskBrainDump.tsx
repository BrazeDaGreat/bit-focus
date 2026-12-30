"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarPlus, Clock3, LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ResponsiveDialog } from "@/components/ui/mobile-drawer";
import { useAIChat } from "@/hooks/useAIChat";
import type { Project } from "@/hooks/useProjects";
import { useTag, type SavedTag } from "@/hooks/useTag";
import { useTasks } from "@/hooks/useTasks";
import { DEFAULT_BASE_URL, isLocalEndpoint } from "@/lib/ai-models";
import { draftBatchFor, draftFields, groupDrafts, MAX_DUMP_LENGTH, projectKey, type DraftGroup, type ReviewTask } from "@/lib/task-drafts";
import { dateInput } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { ProjectPicker, TaskTagPicker } from "./TaskPickers";
import type { ProjectScope } from "./ProjectNavigation";
import { reviewBrainDump } from "./brain-dump-review";

interface BrainDumpProps {
  open: boolean;
  initialText: string;
  initialProjectId: number | null;
  projects: Project[];
  onClose: () => void;
  onAdded: (destination: ProjectScope, originalText: string) => void;
}

const button = "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50 phone:h-12 phone:rounded-xl phone:px-4 phone:text-base";
const primary = cn(button, "bg-primary text-primary-foreground hover:bg-primary/90");
const quiet = cn(button, "text-muted-foreground hover:bg-muted/60");
const field = "w-full min-w-0 rounded-lg bg-transparent px-2 text-base outline-none focus:bg-background focus:ring-2 focus:ring-primary/40 sm:text-sm phone:text-base";
const invalidField = "ring-1 ring-destructive/80 focus:ring-destructive/80";
const issueText = "text-xs text-destructive phone:text-sm";

export function TaskBrainDump({ open, initialText, initialProjectId, projects, onClose, onAdded }: BrainDumpProps) {
  const config = useAIChat((state) => state.aiConfig);
  const savedTags = useTag((state) => state.savedTags);
  const existingTasks = useTasks((state) => state.tasks);
  const [projectId, setProjectId] = useState(initialProjectId);
  // Keep unfinished work in this project when the drawer is dismissed. A new
  // single-task entry typed in the meantime must survive saving the batch.
  const [source, setSource] = useState<{ text: string; original: string } | null>(null);
  const text = source?.text ?? initialText;
  const [groups, setGroups] = useState<DraftGroup[]>([]);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmedDuplicates, setConfirmedDuplicates] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const reviewList = useRef<HTMLDivElement>(null);
  const duplicateNotice = useRef<HTMLParagraphElement>(null);
  const available = useMemo(() => projects.filter((project) => project.status !== "Closed"), [projects]);
  const projectIds = useMemo(() => new Set(available.map((project) => project.id)), [available]);
  const checkedGroups = useMemo(
    () => reviewBrainDump(groups, projectIds, existingTasks),
    [groups, projectIds, existingTasks],
  );

  const baseUrl = config?.baseUrl || DEFAULT_BASE_URL;
  const apiKey = config?.apiKey || config?.groqApiKey || config?.googleApiKey || "";
  const modelId = config?.defaultModelId || "";
  const configured = !!config && !!modelId.trim() && (!!apiKey.trim() || isLocalEndpoint(baseUrl));

  useEffect(() => {
    if (!open || configured) return;
    function refresh() {
      void useAIChat.getState().loadAIConfig().catch(() => {
        setError("Couldn’t load AI settings. Reopen Brain dump to try again.");
      });
    }
    refresh();
    // AI setup opens in a new tab so the user can keep their text here.
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [open, configured]);

  useEffect(() => () => request.current?.abort(), [open]);

  if (!open) return null;
  const selected = checkedGroups.flatMap(({ group, rows }) =>
    rows.filter(({ task }) => task.included).map((row) => ({ ...row, projectId: group.projectId })),
  );
  const hasIssues = checkedGroups.some(({ invalidDestination, rows }) =>
    invalidDestination || rows.some((row) => row.titleInvalid || row.estimateInvalid || row.deadlineInvalid),
  );
  const duplicates = selected.filter((row) => row.duplicate);
  const duplicateKey = JSON.stringify(duplicates.map(({ task, duplicate }) => [task.number, task.title, duplicate?.uid ?? duplicate?.id]));
  const addingDuplicates = duplicates.length > 0 && confirmedDuplicates === duplicateKey;
  const tooLong = text.length > MAX_DUMP_LENGTH;
  const canDraft = configured && !!text.trim() && !tooLong && !busy;

  function updateGroup(group: DraftGroup, changes: Partial<DraftGroup>) {
    setError("");
    setConfirmedDuplicates(null);
    setGroups((current) => current.map((item) => item === group ? { ...item, ...changes } : item));
  }

  async function generate() {
    if (!canDraft || request.current) return;
    setError("");
    if (groups.length) {
      setReview(true);
      return;
    }
    const controller = new AbortController();
    if (!source) setSource({ text, original: initialText });
    request.current = controller;
    setBusy(true);
    try {
      const today = dateInput(new Date());
      const availableTags = savedTags.map(({ t }) => t);
      const response = await fetch("/api/task-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, apiKey, modelId, today, text, availableTags }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok && typeof data?.error === "string") {
        setError(data.error);
        return;
      }
      if (!response.ok) throw new Error();
      const { tasks } = draftBatchFor(today, availableTags, text).parse(data);
      if (!tasks.length) {
        setError("No actions found. Add what you need to do and try again.");
        return;
      }
      setGroups(groupDrafts(tasks, available, projectId));
      setReview(true);
    } catch {
      if (!controller.signal.aborted) setError("Couldn’t draft tasks. Check your connection and try again.");
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  async function save() {
    if (busy || !selected.length || hasIssues) return;
    if (duplicates.length && !addingDuplicates) {
      setConfirmedDuplicates(duplicateKey);
      requestAnimationFrame(() => duplicateNotice.current?.focus());
      return;
    }
    setBusy(true);
    setError("");
    try {
      const availableTags = new Set(useTag.getState().savedTags.map(({ t }) => t));
      await useTasks.getState().addTasks(selected.map(({ task, projectId, estimateMinutes }) => {
        if (projectId === undefined || estimateMinutes === null) throw new Error("Incomplete task");
        const tags = task.tags.filter((tag) => availableTags.has(tag));
        return { ...draftFields(task), projectId, estimateMinutes, tags };
      }));
    } catch {
      setError("No tasks were added. Check the projects and deadlines, then try again.");
      setBusy(false);
      return;
    }
    const ids = new Set(selected.map((entry) => entry.projectId));
    const single = selected[0].projectId;
    const destination = available.find((p) => p.id === single);
    const where = ids.size > 1 ? " across projects" : destination ? ` to ${destination.title}` : "";
    toast.success(`Added ${selected.length} task${selected.length === 1 ? "" : "s"}${where}`);
    onAdded(ids.size > 1 ? "all" : single ?? "none", source?.original ?? initialText);
    setSource(null);
    setConfirmedDuplicates(null);
    setReview(false);
    setGroups([]);
    setProjectId(initialProjectId);
    setBusy(false);
  }

  function focusFirstIssue() {
    const first = reviewList.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center" });
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => { if (!open && !(busy && review)) onClose(); }}
      title={review ? "Review tasks" : "Brain dump"}
      description={review
        ? "Check each project and edit the drafts. Uncheck tasks to skip them."
        : "Type or paste your tasks. Use project names as headings to split them across projects."}
      dialogContentClassName="flex max-h-[90dvh] flex-col rounded-2xl p-5 shadow-xs sm:max-w-xl"
      dialogHeaderClassName="gap-1 pr-6 text-left"
      dialogBodyClassName="flex min-h-0 flex-col gap-3"
      bodyClassName="flex min-h-0 flex-col gap-3 overflow-hidden px-4 pt-2"
    >
      {!review && (
        <fieldset disabled={busy} className="flex min-w-0 shrink-0 items-center gap-3 text-sm">
          <span className="text-muted-foreground">Default project</span>
          <div className="min-w-0 flex-1 [&>button]:mt-0">
            <ProjectPicker projects={available} value={projectId} onChange={(id) => {
              setProjectId(id);
              setGroups((current) => current.map((group) => group.label ? group : { ...group, projectId: id }));
            }} />
          </div>
        </fieldset>
      )}
      {review ? (
        <div ref={reviewList} className="min-h-0 space-y-4 overflow-y-auto overscroll-contain" data-vaul-no-drag>
          {checkedGroups.map(({ group, invalidDestination, rows }) => (
            <section key={group.label} aria-label={group.label || "Default project tasks"}>
              <GroupDestination group={group} projects={available} disabled={busy} invalid={invalidDestination}
                onChange={(id) => updateGroup(group, { projectId: id })} />
              <div className="space-y-1 rounded-xl bg-muted/50 p-1">
                {rows.map(({ task, titleInvalid, estimateInvalid, deadlineInvalid, duplicate }) => (
                  <DraftRow
                    key={task.number}
                    task={task}
                    savedTags={savedTags}
                    disabled={busy}
                    titleInvalid={titleInvalid}
                    estimateInvalid={estimateInvalid}
                    deadlineInvalid={deadlineInvalid}
                    duplicateProject={duplicate
                      ? projects.find((project) => project.id === duplicate.projectId)?.title ?? "No project"
                      : undefined}
                    duplicateDone={!!duplicate?.completedAt}
                    update={(patch) => updateGroup(group, {
                      tasks: group.tasks.map((row) => row === task ? { ...row, ...patch } : row),
                    })}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <textarea
          autoFocus
          aria-label="Brain dump text"
          className={cn(field, "h-44 min-h-20 resize-none rounded-xl bg-muted/60 p-3 leading-relaxed focus:bg-muted/60")}
          placeholder={"University:\nFinish the lab report by tomorrow, about 3h\nEmail my tutor (25th)\n\nStudio:\nSend the revised quote, around 1h"}
          value={text}
          readOnly={busy}
          onChange={(event) => {
            setSource({ text: event.target.value, original: source?.original ?? initialText });
            setGroups([]);
            setConfirmedDuplicates(null);
            setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void generate();
            }
          }}
        />
      )}
      {tooLong && <p role="alert" className="text-sm text-destructive">Split your text into batches of up to {MAX_DUMP_LENGTH.toLocaleString()} characters.</p>}
      {review && hasIssues && (
        <button type="button" className={cn(quiet, "shrink-0 self-start text-destructive")} onClick={focusFirstIssue}>
          Go to first issue
        </button>
      )}
      {review && duplicates.length > 0 && (
        <p ref={duplicateNotice} tabIndex={-1} className="text-sm text-muted-foreground">
          {duplicates.length === 1 ? "1 draft matches an existing task title." : `${duplicates.length} drafts match existing task titles.`}
          {addingDuplicates ? " Choose Add anyway to keep these drafts." : " Review the matches or uncheck drafts to skip them."}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex shrink-0 items-center justify-between gap-2">
        {review ? (
          <>
            <button type="button" className={quiet} disabled={busy} onClick={() => { setError(""); setConfirmedDuplicates(null); setReview(false); }}>
              <ArrowLeft className="size-4" /> Back
            </button>
            <button type="button" className={primary} disabled={busy || !selected.length || hasIssues} onClick={save}>
              {busy ? "Adding…" : addingDuplicates ? "Add anyway" : `Add ${selected.length} task${selected.length === 1 ? "" : "s"}`}
            </button>
          </>
        ) : config && !configured ? (
          <>
            <p className="text-xs text-muted-foreground phone:text-sm">Set up your AI provider and choose a default model first.</p>
            <Link href="/ai" target="_blank" className={cn(primary, "shrink-0")}>Open AI Chat</Link>
          </>
        ) : (
          <>
            {busy ? (
              <button type="button" className={quiet} onClick={() => request.current?.abort()}>Stop</button>
            ) : (
              <span className="min-w-0 truncate text-xs text-muted-foreground phone:text-sm" title={modelId}>
                {config ? `Using ${modelId}` : "Loading AI settings…"}
              </span>
            )}
            <button type="button" className={cn(primary, "shrink-0")} onClick={generate} disabled={!canDraft}>
              {busy ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : <Sparkles className="size-4" />}
              {busy ? "Drafting…" : groups.length ? "Review tasks" : "Draft tasks"}
            </button>
          </>
        )}
      </div>
    </ResponsiveDialog>
  );
}

interface GroupDestinationProps {
  group: DraftGroup;
  projects: Project[];
  disabled: boolean;
  invalid: boolean;
  onChange: (id: number | null) => void;
}

function GroupDestination({ group, projects, disabled, invalid, onChange }: GroupDestinationProps) {
  const issueId = useId();
  const current = projects.find((project) => project.id === group.projectId);
  const showSource = group.label && projectKey(group.label) !== projectKey(current?.title ?? "");
  const count = group.tasks.filter((task) => task.included).length;
  return (
    <fieldset disabled={disabled} className="sticky top-0 z-10 flex min-w-0 items-center gap-3 bg-background pb-2 text-sm">
      {showSource && (
        <span className="max-w-[40%] truncate text-muted-foreground" title={group.label}>{group.label} →</span>
      )}
      <div className="min-w-0 flex-1 [&>button]:mt-0">
        <ProjectPicker projects={projects} value={group.projectId} onChange={onChange}
          invalid={invalid} describedBy={invalid ? issueId : undefined} />
        {invalid && <p id={issueId} className={cn(issueText, "mt-1")}>Choose a destination for these tasks.</p>}
      </div>
      <span className="text-xs text-muted-foreground phone:text-sm">
        <span className="font-mono tabular-nums">{count}</span> {count === 1 ? "task" : "tasks"}
      </span>
    </fieldset>
  );
}

interface DraftRowProps {
  task: ReviewTask;
  savedTags: SavedTag[];
  disabled: boolean;
  titleInvalid: boolean;
  estimateInvalid: boolean;
  deadlineInvalid: "day" | "time" | null;
  duplicateProject?: string;
  duplicateDone: boolean;
  update: (patch: Partial<ReviewTask>) => void;
}

function DraftTimePicker({ value, onChange, disabled, number, invalid, describedBy }: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  number: number;
  invalid: boolean;
  describedBy: string;
}) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState("12");
  const [minute, setMinute] = useState("00");
  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  const hour24 = value ? Number(value.slice(0, 2)) : 0;
  const display = value ? `${hour24 % 12 || 12}:${value.slice(3, 5)} ${hour24 >= 12 ? "PM" : "AM"}` : "Add time";
  const valid = /^\d{1,2}$/.test(hour) && Number(hour) >= 1 && Number(hour) <= 12 && /^\d{1,2}$/.test(minute) && Number(minute) <= 59;
  const save = () => {
    if (!valid) return;
    const hours = Number(hour) % 12 + (period === "PM" ? 12 : 0);
    onChange(`${String(hours).padStart(2, "0")}:${String(Number(minute)).padStart(2, "0")}`);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={(next) => {
      setOpen(next);
      if (next) { setHour(String(hour24 % 12 || 12)); setMinute(value ? value.slice(3, 5) : "00"); setPeriod(hour24 >= 12 ? "PM" : "AM"); }
    }}>
      <PopoverTrigger asChild>
        <button type="button" disabled={disabled} aria-label={`Task ${number} time: ${value ? display : "No time"}`}
          data-invalid={invalid} aria-describedby={invalid ? describedBy : undefined}
          className={cn("flex h-8 items-center gap-1.5 rounded-lg bg-background/70 px-2 text-xs phone:h-12 phone:px-3 phone:text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50",
            invalid && invalidField)}>
          <Clock3 className="size-3.5 text-muted-foreground" />
          <span>{display}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={10} className="w-64 rounded-xl p-3 phone:w-76">
        <form onSubmit={(event) => { event.preventDefault(); save(); }}>
        <p className="text-xs font-medium phone:text-base">Deadline time</p>
        <div className="mt-2 flex items-end gap-2">
          <label className="min-w-0 flex-1 text-[11px] text-muted-foreground phone:text-sm">Hour
            <input type="text" inputMode="numeric" maxLength={2} value={hour} onChange={(event) => setHour(event.target.value.replace(/\D/g, ""))}
              aria-invalid={!!hour && (Number(hour) < 1 || Number(hour) > 12)}
              className="mt-1 h-9 w-full rounded-lg bg-muted px-2 text-center font-mono text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40 phone:h-12 phone:text-base" />
          </label>
          <span className="pb-2 font-medium text-muted-foreground phone:pb-3">:</span>
          <label className="min-w-0 flex-1 text-[11px] text-muted-foreground phone:text-sm">Minute
            <input type="text" inputMode="numeric" maxLength={2} value={minute} onChange={(event) => setMinute(event.target.value.replace(/\D/g, ""))}
              aria-invalid={!!minute && Number(minute) > 59}
              className="mt-1 h-9 w-full rounded-lg bg-muted px-2 text-center font-mono text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40 phone:h-12 phone:text-base" />
          </label>
          <div role="group" aria-label="Time of day" className="flex h-9 rounded-lg bg-muted p-0.5 phone:h-12">
            {(["AM", "PM"] as const).map((option) => <button key={option} type="button" aria-pressed={period === option} onClick={() => setPeriod(option)}
              className={cn("rounded-md px-2 text-xs font-medium phone:px-3 phone:text-base focus-visible:outline-2 focus-visible:outline-primary", period === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{option}</button>)}
          </div>
        </div>
        {!valid && <p className="mt-2 text-xs text-destructive phone:text-sm">Enter an hour from 1–12 and a minute from 0–59.</p>}
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="rounded-lg px-2 py-1.5 text-xs phone:h-12 phone:px-4 phone:text-base text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">Clear</button>
          <button type="submit" disabled={!valid} className="rounded-lg bg-primary px-3 py-1.5 text-xs phone:h-12 phone:px-4 phone:text-base font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">Set time</button>
        </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function DraftRow({ task, savedTags, disabled, update, titleInvalid, estimateInvalid, deadlineInvalid, duplicateProject, duplicateDone }: DraftRowProps) {
  const { number } = task;
  const [showDeadline, setShowDeadline] = useState(!!task.day || !!task.time);
  const issueId = useId();
  const titleIssueId = `${issueId}-title`;
  const estimateIssueId = `${issueId}-estimate`;
  const deadlineIssueId = `${issueId}-deadline`;
  const duplicateId = `${issueId}-duplicate`;
  return (
    <div className="flex items-start gap-1 rounded-lg p-1 hover:bg-muted/60 focus-within:bg-muted">
      <Checkbox
        aria-label={`Include task ${number}`}
        // The box stays small on phones; its touch area does not.
        className="relative mx-2 mt-2.5 size-5 rounded-md phone:mt-3 phone:size-6 phone:after:absolute phone:after:-inset-3"
        disabled={disabled}
        checked={task.included}
        onCheckedChange={(value) => update({ included: value === true })}
      />
      <fieldset disabled={disabled || !task.included} className="min-w-0 flex-1 disabled:opacity-50">
        <div className="flex items-center">
          <input
            aria-label={`Task ${number} title`}
            aria-invalid={titleInvalid}
            aria-describedby={titleInvalid ? titleIssueId : duplicateProject !== undefined ? duplicateId : undefined}
            value={task.title}
            onChange={(event) => update({ title: event.target.value })}
            placeholder="Task title"
            className={cn(field, "h-10 font-medium phone:h-12", titleInvalid && invalidField)}
          />
          {!showDeadline && task.included && (
            <button type="button" className={cn(quiet, "size-9 shrink-0 px-0 phone:size-12 phone:px-0")}
              aria-label={`Add deadline to task ${number}`} onClick={() => setShowDeadline(true)}>
              <CalendarPlus className="size-4" />
            </button>
          )}
        </div>
        {titleInvalid && <p id={titleIssueId} className={cn(issueText, "mt-1 px-2")}>Enter a task title.</p>}
        {duplicateProject !== undefined && (
          <p id={duplicateId} className="px-2 text-xs text-muted-foreground phone:text-sm">
            Possible duplicate · {duplicateProject}{duplicateDone ? " · Completed" : ""}
          </p>
        )}
        <textarea
          aria-label={`Task ${number} notes`}
          value={task.notes}
          onChange={(event) => update({ notes: event.target.value })}
          rows={1}
          placeholder="Add notes…"
          className={cn(field, "block max-h-36 resize-none py-1 text-muted-foreground [field-sizing:content] focus:text-foreground sm:text-xs phone:text-base")}
        />
        <div className="flex flex-wrap items-center gap-1 px-1 pt-1 font-mono text-xs tabular-nums">
          <label className={cn("flex items-center gap-1 rounded-lg bg-background/70 px-2 py-1.5 phone:h-12 phone:gap-2 phone:px-3 phone:text-base focus-within:ring-2 focus-within:ring-primary/40",
            estimateInvalid && "ring-1 ring-destructive/80 focus-within:ring-destructive/80")}>
            <Clock3 className="size-3.5 text-muted-foreground" />
            <input aria-label={`Task ${number} estimate`} className="w-[8ch] bg-transparent outline-none"
              placeholder="Estimate" value={task.estimate}
              aria-invalid={estimateInvalid}
              aria-describedby={estimateInvalid ? estimateIssueId : undefined}
              onChange={(event) => update({ estimate: event.target.value })} />
          </label>
          {showDeadline && <>
            <DatePicker label={`Task ${number} deadline`} value={task.day} placeholder="Add date"
              onChange={(day) => update({ day })} onClear={() => update({ day: "", time: "" })}
              invalid={deadlineInvalid === "day"} describedBy={deadlineInvalid === "day" ? deadlineIssueId : undefined}
              className={cn("h-8 w-auto border-0 bg-background/70 px-2 text-xs shadow-none phone:h-12 phone:px-3 phone:text-sm",
                deadlineInvalid === "day" && invalidField)} />
            <DraftTimePicker number={number} value={task.time} disabled={disabled || !task.included || !task.day}
              invalid={deadlineInvalid === "time"} describedBy={deadlineIssueId}
              onChange={(time) => update({ time })} />
          </>}
          <TaskTagPicker label={`Task ${number} tags`} value={task.tags} savedTags={savedTags}
            disabled={disabled || !task.included} onChange={(tags) => update({ tags })} />
        </div>
        {estimateInvalid && <p id={estimateIssueId} className={cn(issueText, "mt-1 px-2")}>Use a duration like 3h or 45m.</p>}
        {deadlineInvalid && <p id={deadlineIssueId} className={cn(issueText, "mt-1 px-2")}>
          {deadlineInvalid === "day" ? "Choose a valid deadline date." : "Choose a valid time for this date."}
        </p>}
      </fieldset>
    </div>
  );
}
