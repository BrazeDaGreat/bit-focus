import { type JSX, useEffect, useRef, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Button } from "./ui/button";
import { MobileDrawer } from "./ui/mobile-drawer";
import { FaFileCsv, FaFileExport, FaFileImport, FaUpload, FaTriangleExclamation } from "react-icons/fa6";
import { useConfig } from "@/hooks/useConfig";
import { useIsMobile } from "@/hooks/useIsMobile";
import { VERSION } from "@/app/changelog/version";
import { useBackupRestore } from "./BackupRestore";

/**
 * BITF Data Management Component
 *
 * Provides import, export, and upload functionality for BIT Focus data in .bitf.json format.
 * Includes keyboard shortcuts for quick access and handles file operations with
 * proper error handling and user feedback through toast notifications.
 *
 * Features:
 * - Export all application data to .bitf.json file
 * - Import data from .bitf.json files with validation
 * - Upload backup to Discord via webhook
 * - Keyboard shortcuts (W for export, Q for import, E for upload)
 * - Error handling with user-friendly messages
 * - Automatic page reload after successful import
 *
 * @component
 * @returns {JSX.Element} Dropdown menu with import/export/upload options
 *
 * @example
 * ```tsx
 * // Used within the focus page for data management
 * <BITFdata />
 * ```
 *
 * @see {@link SaveManager} for data import/export operations
 */
export default function BITFdata(): JSX.Element {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { prepareRestore, restoreDialog, busy } = useBackupRestore();
  const [isOpen, setIsOpen] = useState(false);
  const webhook = useConfig((s) => s.webhook);
  const isMobile = useIsMobile();
  const hasWebhook = webhook && webhook.trim().length > 0;

  /**
   * Handles data export operation
   *
   * Triggers the export process through SaveManager and provides
   * user feedback via toast notifications. Catches and handles
   * any errors that occur during the export process.
   *
   * @async
   * @returns {Promise<void>}
   */
  const handleExport = async (): Promise<void> => {
    try {
      const { default: SaveManager } = await import("@/lib/SaveManager");
      await SaveManager.exportData({ includeAttachments: true });
      toast.success("Backup exported successfully!", { id: "backup-export" });
    } catch (err) {
      console.error(err);
      toast.error("Export failed.");
    }
  };

  /**
   * Triggers the file input dialog for import
   *
   * Programmatically clicks the hidden file input element
   * to open the file selection dialog for import operations.
   *
   * @returns {void}
   */
  const handleImportClick = useCallback((): void => {
    if (busy) return;
    setIsOpen(false);
    fileInputRef.current?.click();
  }, [busy]);

  /**
   * Handles file selection and import process
   *
   * Processes the selected file through SaveManager import functionality.
   * Provides user feedback and handles the page reload sequence after
   * successful import to ensure all data is properly refreshed.
   *
   * @async
   * @param {React.ChangeEvent<HTMLInputElement>} e - File input change event
   * @returns {Promise<void>}
   */
  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await prepareRestore(file);
  };

  /**
   * Handles upload to Discord webhook
   *
   * Exports the current data and uploads it as a file attachment to the
   * configured Discord webhook. Provides user feedback and handles errors
   * during the upload process.
   *
   * @async
   * @returns {Promise<void>}
   */
  const handleUpload = useCallback(async (): Promise<void> => {
    if (!hasWebhook) {
      toast.error("No webhook configured. Please set a webhook in settings.");
      return;
    }

    try {

      toast.info("Uploading BITF data to Discord...");

      // Get the exported data as JSON
      const { default: SaveManager } = await import("@/lib/SaveManager");
      const data = await SaveManager.exportJSON({ includeAttachments: true });

      // Create a blob and file from the JSON data
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filename = `bitfocus-${timestamp}.bitf.json`;

      // Create FormData for file upload
      const formData = new FormData();
      formData.append("file", blob, filename);

      // Add message content
      const avatarUrl = "https://bitfocus.vercel.app/bit_focus.png";
      formData.append("username", "BIT Focus");
      formData.append("avatar_url", avatarUrl);
      formData.append("content", `📦 Backup uploaded from BIT Focus ${VERSION}`);

      // Send to webhook (axios is only needed for this upload, so load it now)
      const { default: axios } = await import("axios");
      await axios.post(webhook, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      SaveManager.recordCompleteBackupUpload();
      toast.success("BITF data uploaded to Discord successfully!");
    } catch (err) {
      console.error(err);
      toast.error("Upload failed. Check your webhook URL.");
    }
  }, [hasWebhook, webhook]);

  /**
   * Set up keyboard shortcuts when dropdown is open
   *
   * Listens for keyboard events and triggers appropriate actions
   * when specific keys are pressed. Only active when the dropdown
   * is open and not interfering with other input elements.
   */
  useEffect(() => {
    if (!isOpen) return;

    const listener = (e: KeyboardEvent) => {
      // Skip if modifier keys are pressed or if user is typing in inputs
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        document.activeElement &&
        (document.activeElement.tagName === "INPUT" ||
          document.activeElement.tagName === "TEXTAREA")
      )
        return;

      if (e.key.toLowerCase() === "w") {
        e.preventDefault();
        handleExport();
      } else if (e.key.toLowerCase() === "q") {
        e.preventDefault();
        handleImportClick();
      } else if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (hasWebhook) {
          handleUpload();
        }
      }
    };

    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [isOpen, hasWebhook, handleUpload, handleImportClick]);

  const trigger = (
    <Button
      size="icon"
      variant="outline"
      className="rounded-lg"
      aria-label="Manage BIT Focus data"
      title="BITF data"
    >
      <FaFileCsv />
    </Button>
  );

  return (
    <>
      {restoreDialog}
      {/* Hidden File Input for Import */}
      <input
        type="file"
        accept=".bitf.json"
        onChange={handleFileChange}
        ref={fileInputRef}
        className="hidden"
      />

      {isMobile ? (
        <MobileDrawer
          open={isOpen}
          onOpenChange={setIsOpen}
          trigger={trigger}
          title="BIT Focus data"
          description="Export a backup, restore one from your device, or upload it through your webhook."
        >
          <div className="grid gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              className="h-14 touch-manipulation justify-start rounded-xl px-4"
              onClick={() => {
                setIsOpen(false);
                void handleExport();
              }}
            >
              <FaFileExport className="size-4 text-muted-foreground" />
              Export backup
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-14 touch-manipulation justify-start rounded-xl px-4"
              onClick={() => {
                setIsOpen(false);
                handleImportClick();
              }}
            >
              <FaFileImport className="size-4 text-muted-foreground" />
              Import backup
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!hasWebhook}
              className="h-14 touch-manipulation justify-start rounded-xl px-4"
              onClick={() => {
                setIsOpen(false);
                void handleUpload();
              }}
            >
              {hasWebhook ? (
                <FaUpload className="size-4 text-muted-foreground" />
              ) : (
                <FaTriangleExclamation className="size-4 text-yellow-500" />
              )}
              Upload backup
            </Button>
            {!hasWebhook && (
              <p className="px-4 text-sm text-muted-foreground">
                Configure a webhook in settings to enable uploads.
              </p>
            )}
          </div>
        </MobileDrawer>
      ) : (
        <DropdownMenu onOpenChange={setIsOpen}>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={handleExport}>
              <FaFileExport className="mr-2" />
              <span>Export</span>
              <DropdownMenuShortcut>W</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleImportClick}>
              <FaFileImport className="mr-2" />
              <span>Import</span>
              <DropdownMenuShortcut>Q</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={handleUpload}
              disabled={!hasWebhook}
            >
              {hasWebhook ? (
                <FaUpload className="mr-2" />
              ) : (
                <FaTriangleExclamation className="mr-2 text-yellow-500" />
              )}
              <span>Upload</span>
              <DropdownMenuShortcut>A</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
