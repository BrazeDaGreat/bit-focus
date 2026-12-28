/**
 * Quick Message Dropdown Component
 *
 * Provides a dropdown menu for selecting and sending predefined
 * status messages via webhook. Integrates with the existing webhook
 * system to send notifications to Discord or other configured endpoints.
 *
 * Features:
 * - Selectable predefined messages with icons from a dropdown
 * - Visual feedback on send success/failure
 * - Webhook validation before sending
 * - Loading states during transmission
 *
 * @fileoverview Quick message selection and sending dropdown
 * @author BIT Focus Development Team
 * @since v0.13.0-beta
 */

"use client";

import { useState, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { FaMessage } from "react-icons/fa6";
import { QUICK_MESSAGES } from "@/lib/quickMessages";
import { sendMessage } from "@/lib/webhook";
import { useConfig } from "@/hooks/useConfig";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";

/**
 * Quick Message Dropdown Component
 *
 * Renders a dropdown menu with predefined message options that can be sent
 * via webhook. Handles message selection, webhook validation, and
 * provides user feedback on send status.
 *
 * @component
 * @param props.row - What opens the menu, in place of the icon button
 * @returns {JSX.Element} Quick message dropdown menu
 *
 * @example
 * ```tsx
 * <QuickMessageDropdown />
 * ```
 */
export default function QuickMessageDropdown({ row }: { row?: ReactNode } = {}) {
  const webhook = useConfig((s) => s.webhook);
  const name = useConfig((s) => s.name);
  const [sending, setSending] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const isMobile = useIsMobile();

  /**
   * Handles sending a selected quick message via webhook
   *
   * Validates webhook configuration, sends the message, and provides
   * appropriate user feedback based on success or failure.
   *
   * @param {string} message - The predefined message to send
   */
  const handleSendMessage = async (message: string) => {
    // Validate webhook configuration
    if (!webhook) {
      toast.error("No webhook configured. Please set up your webhook in settings.");
      return;
    }

    setSending(true);
    setIsOpen(false);

    try {
      // Format message with user name if available
      const formattedMessage = name ? `${name}: ${message}` : message;

      // Send message via webhook
      const success = await sendMessage(formattedMessage, webhook);

      if (success) {
        toast.success("Message sent successfully!");
      } else {
        toast.error("Failed to send message. Please check your webhook URL.");
      }
    } catch (error) {
      console.error("Error sending quick message:", error);
      toast.error("An error occurred while sending the message.");
    } finally {
      setSending(false);
    }
  };

  const trigger = row ?? (
    <Button
      size="icon"
      variant="outline"
      disabled={sending}
      className="rounded-lg"
      aria-label={sending ? "Sending quick message" : "Send a quick message"}
      title={sending ? "Sending…" : "Quick message"}
    >
      {sending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
        </>
      ) : (
        <>
          <FaMessage />
        </>
      )}
    </Button>
  );

  if (isMobile) {
    return (
      <MobileDrawer
        open={isOpen}
        onOpenChange={setIsOpen}
        trigger={trigger}
        title="Send a quick message"
        description="Choose a status to send through your configured webhook."
      >
        <div className="grid gap-2 pt-2">
          {QUICK_MESSAGES.map((item) => (
            <Button
              key={item.message}
              type="button"
              variant="ghost"
              disabled={sending || !webhook}
              onClick={() => handleSendMessage(item.message)}
              className="min-h-12 h-auto touch-manipulation justify-start whitespace-normal rounded-xl px-4 py-3 text-left"
            >
              <item.icon className="size-4 shrink-0 text-muted-foreground" />
              <span>{item.message}</span>
            </Button>
          ))}
          {!webhook && (
            <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
              No webhook is configured. Add one in settings to send messages.
            </p>
          )}
        </div>
      </MobileDrawer>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Send a Quick Message</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {QUICK_MESSAGES.map((item, index) => (
          <DropdownMenuItem
            key={index}
            onSelect={() => handleSendMessage(item.message)}
            disabled={sending}
            className="flex items-center gap-2 cursor-pointer"
          >
            <item.icon className="h-4 w-4 text-muted-foreground" />
            <span>{item.message}</span>
          </DropdownMenuItem>
        ))}
        {!webhook && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>
              ⚠️ No webhook configured.
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
