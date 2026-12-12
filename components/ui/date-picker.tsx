"use client";

import { format } from "date-fns";
import { CalendarDays, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  id?: string;
  label: string;
  value?: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  minimum?: string;
  maximum?: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
  monthYearDropdowns?: boolean;
}

export function DatePicker({ id, label, value, onChange, onClear, minimum, maximum, placeholder = "Choose date", invalid, describedBy, className, monthYearDropdowns }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T00:00:00`) : undefined;
  const earliest = minimum ? new Date(`${minimum}T00:00:00`) : undefined;
  const latest = maximum ? new Date(`${maximum}T00:00:00`) : undefined;
  const display = selected ? format(selected, "MMM d, yyyy") : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline"
          aria-label={`${label}: ${display}`} aria-invalid={invalid} aria-describedby={describedBy}
          className={cn("h-10 w-full justify-start gap-2 rounded-lg bg-background font-normal",
            !value && "text-muted-foreground", className)}>
          <CalendarDays aria-hidden="true" className="text-muted-foreground" />
          <span className="min-w-0 truncate">{display}</span>
          <ChevronDown aria-hidden="true" className="ml-auto size-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={10} className="max-h-[var(--radix-popover-content-available-height)] w-auto overflow-y-auto overscroll-contain rounded-xl p-0">
        <Calendar mode="single" required selected={selected} defaultMonth={selected ?? (monthYearDropdowns ? latest : earliest)}
          captionLayout={monthYearDropdowns ? "dropdown" : "label"}
          startMonth={earliest}
          endMonth={latest}
          disabled={[
            ...(earliest ? [{ before: earliest }] : []),
            ...(latest ? [{ after: latest }] : []),
          ]}
          autoFocus onSelect={(date) => {
            if (!date) return;
            onChange(format(date, "yyyy-MM-dd"));
            setOpen(false);
          }} />
        {onClear && value && (
          <div className="border-t p-2">
            <Button type="button" variant="ghost" className="w-full" onClick={() => { onClear(); setOpen(false); }}>Clear date</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function BirthDatePicker({ id, value, onChange, className }: Pick<DatePickerProps, "id" | "value" | "onChange" | "className">) {
  return (
    <DatePicker
      id={id}
      label="Date of birth"
      value={value}
      onChange={onChange}
      onClear={() => onChange("")}
      minimum="1900-01-01"
      maximum={format(new Date(), "yyyy-MM-dd")}
      monthYearDropdowns
      className={className}
    />
  );
}
