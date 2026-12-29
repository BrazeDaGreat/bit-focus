"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ReviewRange({ label, value, onChange, options }: {
  label: string; value: number; onChange: (value: number) => void;
  options: { value: number; label: string }[];
}) {
  const selected = options.find((option) => option.value === value)?.label;
  return <Select value={String(value)} onValueChange={(next) => onChange(Number(next))}>
    <SelectTrigger size="sm" aria-label={`${label} range, ${selected}`} className="gap-1 rounded-lg border-0 bg-muted/40 px-2 text-xs shadow-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
      <SelectValue />
    </SelectTrigger>
    <SelectContent align="start" className="rounded-xl shadow-xs">
      {options.map((option) => <SelectItem key={option.value} value={String(option.value)} className="min-h-9 rounded-lg">{option.label}</SelectItem>)}
    </SelectContent>
  </Select>;
}
