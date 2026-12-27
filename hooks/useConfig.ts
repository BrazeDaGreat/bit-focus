/**
 * User Configuration Hook - Settings and Preferences Management
 *
 * This Zustand-based hook manages user configuration data including personal
 * information, application preferences, and external service integrations.
 * It provides a centralized store for user settings with persistent storage
 * via IndexedDB and real-time updates across the application.
 *
 * Features:
 * - Persistent user configuration storage
 * - Automatic data loading and synchronization
 * - Type-safe configuration management
 * - Loading state handling for UI feedback
 * - Database integration with error handling
 * - Single source of truth for user preferences
 *
 * Configuration Data:
 * - User name and personal information
 * - Date of birth for age calculations
 * - Discord webhook URL for notifications
 * - Future extensibility for additional settings
 *
 * Storage Architecture:
 * - Uses IndexedDB via Dexie for persistence
 * - Single configuration record per application instance
 * - Automatic overwrite of existing configuration
 * - Zustand for reactive state management
 *
 * Dependencies:
 * - Zustand for state management
 * - Database instance for persistence
 * - TypeScript for type safety
 *
 * @fileoverview User configuration management with persistent storage
 * @author BIT Focus Development Team
 * @since v0.1.0-alpha
 */

import { create } from "zustand";
import db, { ensureOpen } from "@/lib/db";
import { loadErrorMessage } from "@/lib/store-loader";

/** Toggleable app features. Pages for disabled features are hidden. */
export type FeatureKey = "calendar" | "aiChat" | "projects" | "notes" | "rewards";

export type FeatureToggles = Record<FeatureKey, boolean>;

export const DEFAULT_FEATURE_TOGGLES: FeatureToggles = {
  calendar: true,
  aiChat: true,
  projects: true,
  notes: true,
  rewards: true,
};

/** Profile fields stored on the configuration record */
export interface ConfigFields {
  name: string;
  dob: Date | null;
  webhook: string;
  currency: string;
  sendWebhookUpdates: boolean;
}

/**
 * Configuration State Interface
 *
 * Defines the complete structure of user configuration state including
 * data properties, loading states, and available actions for configuration
 * management throughout the application.
 */
interface ConfigState {
  /** User's display name */
  name: string;
  /** User's date of birth for age calculations */
  dob: Date | null;
  /** Discord webhook URL for notifications */
  webhook: string;
  /** Whether to send timer status updates to the webhook */
  sendWebhookUpdates: boolean;
  /** User's preferred currency */
  currency: string;
  /** Which optional features (pages) are enabled */
  featureToggles: FeatureToggles;
  /** Loading state indicator for UI feedback */
  loadingConfig: boolean;
  /** Why the last load failed. A profile that can't be read is not a missing one. */
  loadError: string | null;
  /** Function to update configuration with new values */
  setConfig: (name: string, dob: Date | null, webhook: string, currency: string, sendWebhookUpdates?: boolean) => Promise<void>;
  /** Update some fields, keeping every other field on the record */
  updateConfig: (changes: Partial<ConfigFields>) => Promise<void>;
  /** Function to enable/disable a single feature */
  setFeatureToggle: (key: FeatureKey, enabled: boolean) => Promise<void>;
  /** Function to load configuration from database */
  loadConfig: () => Promise<void>;
}

/**
 * User Configuration Store
 *
 * Creates a Zustand store for managing user configuration data with
 * persistent storage and reactive updates. The store handles both
 * local state management and database operations for configuration
 * persistence across application sessions.
 *
 * The store maintains a single configuration record and automatically
 * overwrites existing configuration when updated. This ensures data
 * consistency and prevents configuration conflicts.
 *
 * @hook
 * @returns {ConfigState} Configuration state and management functions
 *
 * @example
 * ```tsx
 * // Basic configuration usage
 * function UserProfile() {
 *   const { name, dob, webhook, loadingConfig, setConfig, loadConfig } = useConfig();
 *
 *   useEffect(() => {
 *     loadConfig();
 *   }, [loadConfig]);
 *
 *   if (loadingConfig) {
 *     return <LoadingSpinner />;
 *   }
 *
 *   return (
 *     <div>
 *       <h1>Welcome, {name}</h1>
 *       <p>Age: {calculateAge(dob)} years</p>
 *     </div>
 *   );
 * }
 *
 * // Configuration form
 * function SettingsForm() {
 *   const { setConfig } = useConfig();
 *
 *   const handleSubmit = async (formData) => {
 *     await setConfig(
 *       formData.name,
 *       new Date(formData.birthDate),
 *       formData.webhookUrl
 *     );
 *   };
 *
 *   return <ConfigForm onSubmit={handleSubmit} />;
 * }
 * ```
 *
 * @see {@link db} for database operations
 * @see {@link https://github.com/pmndrs/zustand} for Zustand documentation
 */
export const useConfig = create<ConfigState>((set, get) => ({
  name: "NULL",
  dob: null,
  webhook: "",
  sendWebhookUpdates: false,
  currency: "USD", // Add this line
  featureToggles: DEFAULT_FEATURE_TOGGLES,
  loadingConfig: true,
  loadError: null,

  /**
   * Set User Configuration
   *
   * Updates the user configuration with new values and persists them
   * to the database. Automatically overwrites any existing configuration
   * to maintain data consistency and prevent duplicate records.
   *
   * The function handles database operations with proper error logging
   * and updates the local state immediately after successful database
   * operations for responsive UI feedback.
   *
   * @async
   * @param {string} name - User's display name
   * @param {Date} dob - User's date of birth
   * @param {string} webhook - Discord webhook URL
   * @param {string} currency - User's preferred currency
   * @returns {Promise<void>} Resolves when configuration is saved
   *
   * @example
   * ```typescript
   * // Update user configuration
   * await setConfig(
   *   "John Doe",
   *   new Date("1990-01-15"),
   *   "https://discord.com/api/webhooks/...",
   *   "USD"
   * );
   * ```
   */
  setConfig: async (name, dob, webhook, currency, sendWebhookUpdates = false) => {
    await get().updateConfig({ name, dob, webhook, currency, sendWebhookUpdates });
  },

  /**
   * Update Configuration Fields
   *
   * Merges the changes into the stored record. The record is keyed by name,
   * so it is replaced rather than modified — but every field is carried
   * over, including ones this store doesn't know about, so nothing is lost.
   *
   * @async
   * @param changes - Fields to change
   */
  updateConfig: async (changes) => {
    await db.transaction("rw", db.configuration, async () => {
      const existing = await db.configuration.toCollection().first();
      const state = get();
      const next = {
        name: state.name,
        dob: state.dob,
        webhook: state.webhook,
        currency: state.currency,
        sendWebhookUpdates: state.sendWebhookUpdates,
        ...(existing ?? {}),
        featureToggles: state.featureToggles,
        ...changes,
      };
      if (existing) await db.configuration.delete(existing.name);
      await db.configuration.add(next);
    });

    set(changes);
  },

  /**
   * Enable/Disable Feature
   *
   * Updates a single feature toggle and persists it to the existing
   * configuration record (if one exists).
   */
  setFeatureToggle: async (key, enabled) => {
    await db.configuration
      .toCollection()
      .modify((config) => {
        config.featureToggles = { ...config.featureToggles, [key]: enabled };
      });
    set((state) => ({ featureToggles: { ...state.featureToggles, [key]: enabled } }));
  },

  /**
   * Load User Configuration
   *
   * Retrieves user configuration from the database and updates the
   * local state. Handles cases where no configuration exists and
   * provides proper error handling for database operations.
   *
   * Sets loading state during the operation to provide UI feedback
   * and ensures the loading state is cleared regardless of operation
   * success or failure.
   *
   * @async
   * @returns {Promise<void>} Resolves when configuration is loaded
   *
   * @example
   * ```typescript
   * // Load configuration on component mount
   * useEffect(() => {
   *   loadConfig();
   * }, [loadConfig]);
   * ```
   */
  loadConfig: async () => {
    set({ loadingConfig: true });
    try {
      await ensureOpen();
      // Fetch first (and only) configuration record
      const config = await db.configuration.toCollection().first();
      set({ loadError: null });
      if (config) {
        set({
          name: config.name,
          dob: config.dob,
          webhook: config.webhook || "", // Handle optional webhook
          sendWebhookUpdates: config.sendWebhookUpdates === true, // Default to false if undefined
          currency: config.currency || "USD", // Handle optional currency
          featureToggles: { ...DEFAULT_FEATURE_TOGGLES, ...config.featureToggles }, // Missing keys default ON
        });
      }
    } catch (error) {
      console.error("Failed to load configuration:", error);
      set({ loadError: loadErrorMessage(error) });
    } finally {
      // Always clear loading state
      set({ loadingConfig: false });
    }
  },
}));
