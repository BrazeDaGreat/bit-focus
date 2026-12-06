import { useId, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { CanvasEdge, CanvasNode, CanvasSide } from "@/lib/note-pages/canvas";
import { PAGE_COLORS, type PageColor } from "@/lib/note-pages/shared";
import { noteTitle, type Note } from "@/lib/notes";
import { CanvasImage, CanvasPageLink, canvasPageTitle, nodeKinds } from "./CanvasObjects";
import { SIDES, type Bounds } from "./geometry";

const fieldClass = "h-9 w-full min-w-0 rounded-lg bg-background";

export interface CanvasOption { value: string; label: string }

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1 text-xs font-medium text-muted-foreground">
    <span>{label}</span>
    {children}
  </label>;
}

function CanvasSelect({ name, label, options, value, placeholder, required }: {
  name: string; label: string; options: CanvasOption[]; value?: string; placeholder?: string; required?: boolean;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select name={name} defaultValue={value} required={required}>
        <SelectTrigger id={id} className={fieldClass}><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>{options.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}

function ColorField({ value }: { value?: PageColor }) {
  return <CanvasSelect name="color" label="Color" value={value || "default"}
    options={PAGE_COLORS.map((color) => ({ value: color, label: color.charAt(0).toUpperCase() + color.slice(1) }))} />;
}

function colorFrom(fields: FormData): PageColor | undefined {
  const color = fields.get("color") as PageColor;
  return color === "default" ? undefined : color;
}

function Details({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
    <SheetContent className="w-full gap-0 sm:max-w-md" aria-describedby={undefined} onCloseAutoFocus={(event) => event.preventDefault()}>
      <header className="border-b px-5 py-4 pr-12"><SheetTitle>{title}</SheetTitle></header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
    </SheetContent>
  </Sheet>;
}

export function AddCanvasPageLink({ pages, onAdd, onClose }: {
  pages: Note[];
  onAdd: (target: Note) => void;
  onClose: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const uid = new FormData(event.currentTarget).get("page");
    const target = pages.find((page) => page.uid === uid);
    if (target) onAdd(target);
  }

  return <Details title="Add page link" onClose={onClose}>
    {pages.length ? <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <div className="min-w-48 flex-1">
        <CanvasSelect name="page" label="Page" placeholder="Choose a page" required
          options={pages.flatMap((page) => page.uid ? [{ value: page.uid, label: noteTitle(page) }] : [])} />
      </div>
      <Button type="submit" className="rounded-lg">Add link</Button>
    </form> : <p className="text-sm text-muted-foreground">Create another page in Notes to link it here.</p>}
  </Details>;
}

interface CardDetailsProps {
  node: CanvasNode;
  pages: Note[];
  target?: Note;
  readOnly: boolean;
  flush: () => Promise<void>;
  onClose: () => void;
  onApply: (bounds: Bounds, color: PageColor | undefined, label: string, page?: Note) => void;
  onRemove: () => void;
}

const boundsFields = [
  { field: "x", label: "X position" }, { field: "y", label: "Y position" },
  { field: "w", label: "Width", min: 24 }, { field: "h", label: "Height", min: 24 },
] as const;

export function CanvasCardDetails({
  node, pages, target, readOnly, flush, onClose, onApply, onRemove,
}: CardDetailsProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const bounds = { x: Number(fields.get("x")), y: Number(fields.get("y")), w: Number(fields.get("w")), h: Number(fields.get("h")) };
    if (!Object.values(bounds).every(Number.isFinite) || bounds.w < 24 || bounds.h < 24) return;
    onApply(bounds, colorFrom(fields), String(fields.get("label") ?? ""), pages.find((page) => page.uid === fields.get("page")));
  }

  return <Details title={`${nodeKinds[node.type].name} settings`} onClose={onClose}>
    {node.type === "page" && <div className="mb-2"><CanvasPageLink node={node} target={target} flush={flush} /></div>}
    {node.type === "image" && <CanvasImage key={node.asset} node={node} className="mb-3 max-h-48 max-w-md rounded-lg bg-background" />}
    {readOnly && (node.type === "shape" || node.type === "group") && <p className="text-sm">{node.label || nodeKinds[node.type].name}</p>}
    {!readOnly && <form key={`${node.x}:${node.y}:${node.w}:${node.h}`} onSubmit={submit} className="grid gap-3">
      {node.type === "page" && <CanvasSelect label="Linked page" name="page" value={node.noteUid} options={[
        ...(!pages.some((page) => page.uid === node.noteUid) ? [{ value: node.noteUid, label: canvasPageTitle(node, target) }] : []),
        ...pages.flatMap((page) => page.uid ? [{ value: page.uid, label: noteTitle(page) }] : []),
      ]} />}
      {(node.type === "image" || node.type === "shape" || node.type === "group") && <Field label={node.type === "image" ? "Alternative text" : "Label"}>
        <Input name="label" className={fieldClass} defaultValue={node.type === "image" ? node.alt : node.label} />
      </Field>}
      <div className="grid grid-cols-2 gap-3">
        {boundsFields.map((item) => <Field key={item.field} label={item.label}>
          <Input name={item.field} type="number" step="any" min={"min" in item ? item.min : undefined}
            className={`${fieldClass} font-mono tabular-nums`} defaultValue={node[item.field]} required />
        </Field>)}
        <ColorField value={node.color} />
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" className="rounded-lg text-destructive hover:text-destructive"
          title="Remove this card and its connections" onClick={onRemove}>Remove card</Button>
        <Button type="submit" className="rounded-lg">Apply card settings</Button>
      </div>
    </form>}
  </Details>;
}

function AnchorField({ name, label, side }: { name: string; label: string; side?: CanvasSide }) {
  return <CanvasSelect name={name} label={label} value={side ?? "auto"}
    options={[{ value: "auto", label: "Automatic" }, ...SIDES.map((side) => ({ value: side, label: side.charAt(0).toUpperCase() + side.slice(1) }))]} />;
}

export function CanvasConnectionDetails({ edge, cards, onClose, onApply, onRemove }: {
  edge: CanvasEdge;
  cards: CanvasOption[];
  onClose: () => void;
  onApply: (edge: Omit<CanvasEdge, "id">) => void;
  onRemove: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const from = String(fields.get("from") ?? ""), to = String(fields.get("to") ?? "");
    if (!cards.some((card) => card.value === from) || !cards.some((card) => card.value === to)) return;
    onApply({
      from, to, label: String(fields.get("label") ?? "").trim() || undefined,
      fromSide: SIDES.find((side) => side === fields.get("fromSide")),
      toSide: SIDES.find((side) => side === fields.get("toSide")),
      arrow: fields.get("arrow") as CanvasEdge["arrow"],
      color: colorFrom(fields),
    });
  }

  return <Details title="Edit connection" onClose={onClose}>
    <form onSubmit={submit} className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <CanvasSelect name="from" label="From card" value={edge.from} options={cards} required />
        <CanvasSelect name="to" label="To card" value={edge.to} options={cards} required />
        <AnchorField name="fromSide" label="From side" side={edge.fromSide} />
        <AnchorField name="toSide" label="To side" side={edge.toSide} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label="Label">
          <Input name="label" className={fieldClass} defaultValue={edge.label} />
        </Field></div>
        <CanvasSelect name="arrow" label="Arrow" value={edge.arrow ?? "end"}
          options={[{ value: "none", label: "None" }, { value: "end", label: "At end" }, { value: "both", label: "Both ends" }]} />
        <ColorField value={edge.color} />
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" className="rounded-lg text-destructive hover:text-destructive" onClick={onRemove}>Remove connection</Button>
        <Button type="submit" className="rounded-lg">Save connection</Button>
      </div>
    </form>
  </Details>;
}
