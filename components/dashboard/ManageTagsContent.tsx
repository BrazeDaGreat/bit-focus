"use client";

import { type JSX, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import ColorPicker from "@/components/ui/color-picker";
import { useTag } from "@/hooks/useTag";
import { formatGoalMinutes, parseGoalDuration, useTagGoals } from "@/hooks/useTagGoals";

const DEFAULT_TAG_COLOR = "#3b82f6";

export default function ManageTagsContent(): JSX.Element {
  const savedTags = useTag((s) => s.savedTags);
  const addSavedTag = useTag((s) => s.addSavedTag);
  const removeSavedTag = useTag((s) => s.removeSavedTag);
  const goals = useTagGoals((s) => s.goals);
  const removeGoal = useTagGoals((s) => s.removeGoal);
  const [removing, setRemoving] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(DEFAULT_TAG_COLOR);
  const trimmed = name.trim();
  const duplicate = savedTags.some(({ t }) => t.toLowerCase() === trimmed.toLowerCase());

  return (
    <div className="space-y-4 pb-1">
      {savedTags.length ? (
        <div>
          <div className="mb-1 flex items-center justify-between gap-2 px-2 text-xs font-medium text-muted-foreground">
            <span>Saved tags <span className="font-mono tabular-nums">({savedTags.length})</span></span>
            <span className="mr-12">Weekly goal</span>
          </div>
          <ul className="max-h-[36dvh] overflow-y-auto overscroll-contain rounded-xl bg-muted/40 p-1">
            {savedTags.map(({ t, c }) => (
              <li key={t} className="rounded-lg p-1 hover:bg-muted/60">
                <div className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: c }} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium" title={t}>{t}</span>
                  <GoalField key={`${t}:${goals[t] ?? ""}`} tag={t} minutes={goals[t]} />
                  <Button
                    type="button" variant="ghost" size="icon"
                    className="size-10 shrink-0 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    title={`Remove ${t}`} aria-label={`Remove ${t}`} aria-expanded={removing === t}
                    onClick={() => setRemoving(removing === t ? null : t)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                {removing === t && (
                  <div className="mt-1 space-y-2 rounded-lg bg-background p-3">
                    <p className="text-sm break-words">Remove <strong>{t}</strong>{goals[t] ? " and its weekly goal" : ""}? Past sessions keep their tag.</p>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" className="h-10 rounded-lg" onClick={() => setRemoving(null)}>Cancel</Button>
                      <Button type="button" variant="destructive" className="h-10 rounded-lg" onClick={() => {
                        removeSavedTag(t);
                        removeGoal(t);
                        setRemoving(null);
                      }}>Remove tag</Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Enter a goal like 5h or 90m. Press Enter or leave the field to save. Clear it to remove the goal.</p>
        </div>
      ) : (
        <p className="rounded-xl bg-muted/40 p-4 text-sm">Add your first tag to set a weekly focus goal.</p>
      )}

      <form
        className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[1fr_auto_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          if (!trimmed || duplicate) return;
          addSavedTag(trimmed, color);
          setName("");
          setColor(DEFAULT_TAG_COLOR);
        }}
      >
        <div className="min-w-0 space-y-2">
          <Label htmlFor="tag-name">Tag name</Label>
          <Input id="tag-name" className="h-10 rounded-lg" placeholder="e.g. Study"
            value={name} onChange={(event) => setName(event.target.value)}
            aria-invalid={duplicate} aria-describedby={duplicate ? "tag-error" : undefined} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tag-color">Color</Label>
          <ColorPicker id="tag-color" value={color} onChange={setColor} className="h-10 rounded-lg" />
        </div>
        <Button type="submit" className="col-span-2 h-10 rounded-lg sm:col-span-1" disabled={!trimmed || duplicate}>
          <Plus className="size-4" /> Add tag
        </Button>
        {duplicate && <p id="tag-error" role="alert" className="col-span-full text-xs text-destructive">That tag is already saved.</p>}
      </form>
    </div>
  );
}

/**
 * Weekly goal for one saved tag, edited in place. Saves on blur or Enter;
 * clearing the field removes the goal.
 */
function GoalField({ tag, minutes }: { tag: string; minutes: number | undefined }): JSX.Element {
  const setGoal = useTagGoals((s) => s.setGoal);
  const removeGoal = useTagGoals((s) => s.removeGoal);
  const initial = minutes !== undefined ? formatGoalMinutes(minutes) : "";
  const [text, setText] = useState(initial);
  const [invalid, setInvalid] = useState(false);

  const commit = () => {
    if (text.trim() === "") {
      if (minutes !== undefined) removeGoal(tag);
      setInvalid(false);
      return;
    }
    const parsed = parseGoalDuration(text);
    if (parsed === null) {
      setInvalid(true);
      return;
    }
    if (parsed !== minutes) setGoal(tag, parsed);
    setText(formatGoalMinutes(parsed));
    setInvalid(false);
  };

  return (
    <div className="w-24 shrink-0">
      <Input
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          } else if (event.key === "Escape" && text !== initial) {
            event.stopPropagation();
            setText(initial);
            setInvalid(false);
          }
        }}
        placeholder="No goal"
        aria-label={`Weekly goal for ${tag}`}
        aria-invalid={invalid}
        title={invalid ? "Enter a duration like 10h, 90m or 1h30" : "Weekly goal, e.g. 10h or 1h30"}
        className="h-10 rounded-lg bg-background px-2 text-right font-mono tabular-nums"
      />
      {invalid && <p role="alert" className="mt-1 text-xs text-destructive">Use 1m to 168h</p>}
    </div>
  );
}
