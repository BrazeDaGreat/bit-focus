"use client";

import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

interface PageItemSheetProps {
  id?: string;
  title: string;
  itemName: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  onRemove?: () => void;
  onAdd?: () => void;
  addDisabled?: boolean;
  onRestoreFocus: () => void;
}

export function PageItemSheet({ id, title, itemName, description, children, onClose, onRemove, onAdd, addDisabled, onRestoreFocus }: PageItemSheetProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent id={id} className="w-full gap-0 sm:max-w-xl"
        {...(!description && { "aria-describedby": undefined })}
        onInteractOutside={(event) => { if (onAdd) event.preventDefault(); }}
        onCloseAutoFocus={(event) => {
        event.preventDefault();
        onRestoreFocus();
      }}>
        <header className="border-b px-5 py-4 pr-12 sm:px-6 sm:pr-12">
          <SheetTitle className="text-base">{title}</SheetTitle>
          {description && <SheetDescription className="mt-0.5">{description}</SheetDescription>}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {children}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 sm:px-6">
          {confirmDelete ? (
            <>
              <p className="text-sm font-medium" role="status">Delete this {itemName}?</p>
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
                <Button variant="destructive" onClick={onRemove}>Delete {itemName}</Button>
              </div>
            </>
          ) : (
            <>
              {onRemove && <Button variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden="true" /> Delete
              </Button>}
              <div className="ml-auto flex gap-2">
                {onAdd && <Button variant="ghost" onClick={onClose}>Cancel</Button>}
                <Button onClick={onAdd ?? onClose} disabled={addDisabled}>{onAdd ? `Add ${itemName}` : "Done"}</Button>
              </div>
            </>
          )}
        </footer>
      </SheetContent>
    </Sheet>
  );
}
