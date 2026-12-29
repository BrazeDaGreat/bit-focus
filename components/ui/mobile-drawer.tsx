"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";

interface MobileDrawerProps {
  children: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  contentClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
}

interface ResponsiveDialogProps extends MobileDrawerProps {
  dialogContentClassName?: string;
  dialogHeaderClassName?: string;
  dialogBodyClassName?: string;
}

/**
 * Shared Android-style bottom drawer used by mobile menus and focused tasks.
 * The body owns scrolling while the title and drag handle remain stable.
 */
export function MobileDrawer({
  children,
  title,
  description,
  trigger,
  open,
  onOpenChange,
  contentClassName,
  headerClassName,
  bodyClassName,
}: MobileDrawerProps) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (open === false || !viewport) return;
    let frame = 0;
    function reveal() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const input = document.activeElement;
        if (input instanceof HTMLElement && body.current?.contains(input) &&
            input.matches("input,textarea,[contenteditable=true]")) {
          input.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      });
    }
    viewport.addEventListener("resize", reveal);
    return () => {
      viewport.removeEventListener("resize", reveal);
      cancelAnimationFrame(frame);
    };
  }, [open]);
  return (
    <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false} closeThreshold={0.32}>
      {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
      <DrawerContent
        onEscapeKeyDown={event => {
          if (event.target instanceof HTMLInputElement && event.target.type === "search" && event.target.value) {
            event.preventDefault();
            event.target.setRangeText("", 0, event.target.value.length);
            event.target.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }}
        className={cn(
          "max-h-[min(88dvh,48rem)] rounded-t-[1.75rem]",
          contentClassName
        )}
      >
        <DrawerHeader className={cn("relative shrink-0 px-5 pb-2 pt-4 pr-16 text-left", headerClassName)}>
          <DrawerClose aria-label="Close drawer" className="absolute right-3 top-1.5 grid size-11 touch-manipulation place-items-center rounded-full text-muted-foreground active:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-5" aria-hidden />
          </DrawerClose>
          <DrawerTitle className="text-xl leading-tight">{title}</DrawerTitle>
          {description && (
            <DrawerDescription className="leading-relaxed">
              {description}
            </DrawerDescription>
          )}
        </DrawerHeader>
        <div
          ref={body}
          data-vaul-no-drag
          className={cn(
            "min-h-0 overflow-y-auto overscroll-contain scroll-py-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] [&_button:active:not(:disabled)]:opacity-75",
            bodyClassName
          )}
        >
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** Mobile drawer with a conventional dialog fallback for larger screens. */
export function ResponsiveDialog({
  children,
  title,
  description,
  trigger,
  open,
  onOpenChange,
  contentClassName,
  headerClassName,
  bodyClassName,
  dialogContentClassName,
  dialogHeaderClassName,
  dialogBodyClassName,
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <MobileDrawer
        open={open}
        onOpenChange={onOpenChange}
        trigger={trigger}
        title={title}
        description={description}
        contentClassName={contentClassName}
        headerClassName={headerClassName}
        bodyClassName={bodyClassName}
      >
        {children}
      </MobileDrawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className={dialogContentClassName}>
        <DialogHeader className={dialogHeaderClassName}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className={dialogBodyClassName}>{children}</div>
      </DialogContent>
    </Dialog>
  );
}
