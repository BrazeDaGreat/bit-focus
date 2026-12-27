/**
 * Project Management Hook - Comprehensive Project, Milestone, and Issue Management
 *
 * This Zustand-based hook manages all project-related data including projects,
 * milestones, and issues. It provides a complete project management system with
 * hierarchical organization and progress tracking capabilities.
 *
 * Features:
 * - Complete CRUD operations for projects, milestones, and issues
 * - Automatic progress calculation for milestones based on issue completion
 * - Hierarchical data relationships (Projects > Milestones > Issues)
 * - Type-safe data handling with TypeScript interfaces
 * - Real-time state synchronization across components
 * - Database integration with error handling
 * - Loading state management for better UX
 *
 * Data Structure:
 * - Projects: Top-level containers with markdown notes
 * - Milestones: Project subdivisions with budgets and deadlines
 * - Issues: Individual tasks within milestones with labels and descriptions
 *
 * Progress Calculation:
 * - Milestone progress = (completed issues / total issues) * 100
 * - Project progress = average of milestone progress values
 *
 * Dependencies:
 * - Zustand for state management
 * - Database instance for persistence
 * - TypeScript for type safety
 *
 * @fileoverview Comprehensive project management state and operations
 * @author BIT Focus Development Team
 * @since v0.9.0-alpha
 */

import { create } from "zustand";
import { createStoreLoader, loadErrorMessage } from "@/lib/store-loader";
import db, { QuickLink } from "@/lib/db";
import { useTasks } from "@/hooks/useTasks";

/**
 * Project Data Interface
 */
export interface Project {
  uid?: string;
  /** Unique project identifier */
  id?: number;
  /** Project title */
  title: string;
  /** Project status */
  status: "Scheduled" | "Active" | "Closed";
  /** Project version */
  version: string;
  /** Markdown-enabled notes */
  notes: string;
  /** lucide-react icon name (PascalCase, e.g. "GraduationCap"); unset = default icon */
  icon?: string;
  /** Creation timestamp */
  createdAt: Date;
  /** Last update timestamp */
  updatedAt: Date;
  /** Quick links */
  quickLinks: QuickLink[];
}

/**
 * Milestone Data Interface
 */
export interface Milestone {
  /** Unique milestone identifier */
  id?: number;
  /** Parent project ID */
  projectId: number;
  /** Milestone title */
  title: string;
  /** Milestone status */
  status: "Scheduled" | "Active" | "Closed" | "Paid";
  /** Milestone deadline (optional) */
  deadline?: Date;
  /** Budget amount (in preferred currency) */
  budget: number;
  /** Creation timestamp */
  createdAt: Date;
  /** Last update timestamp */
  updatedAt: Date;
}

/**
 * Issue Data Interface
 */
export interface Issue {
  /** Unique issue identifier */
  id?: number;
  /** Parent milestone ID */
  milestoneId: number;
  /** Issue title */
  title: string;
  /** Issue label from predefined list */
  label: string;
  /** Issue due date (optional) */
  dueDate?: Date;
  /** Issue status */
  status: "Open" | "Close";
  /** Issue description */
  description: string;
  /** Creation timestamp */
  createdAt: Date;
  /** Last update timestamp */
  updatedAt: Date;
}

/**
 * Enhanced Milestone with Progress Calculation
 */
export interface MilestoneWithProgress extends Milestone {
  /** Calculated progress percentage (0-100) */
  progress: number;
  /** Number of completed issues */
  completedIssues: number;
  /** Total number of issues */
  totalIssues: number;
}

/**
 * Enhanced Project with Aggregated Data
 */
export interface ProjectWithStats extends Project {
  /** Associated milestones with progress */
  milestones: MilestoneWithProgress[];
  /** Overall project progress */
  progress: number;
  /** Total project budget (sum of milestone budgets) */
  totalBudget: number;
}

/**
 * Categorized Upcoming Issues Interface
 *
 * Defines the structure for categorized upcoming issues with
 * separate arrays for different time periods.
 */
export interface CategorizedUpcomingIssues {
  /** Issues overdue */
  overdue: (Issue & { milestone: Milestone; project: Project })[];
  /** Issues due today */
  today: (Issue & { milestone: Milestone; project: Project })[];
  /** Issues due tomorrow */
  tomorrow: (Issue & { milestone: Milestone; project: Project })[];
  /** Issues due in the next 7 days (excluding today and tomorrow) */
  next7days: (Issue & { milestone: Milestone; project: Project })[];
}

/**
 * Predefined Issue Labels
 */
export const ISSUE_LABELS = [
  "Bug",
  "Feature",
  "Enhancement",
  "Documentation",
  "Question",
  "Research",
  "Design",
  "Testing",
  "Deployment",
  "Maintenance",
] as const;

export type IssueLabel = (typeof ISSUE_LABELS)[number];

/**
 * Projects State Management Interface
 */
interface ProjectsState {
  /** Array of all projects */
  projects: Project[];
  /** Array of all milestones */
  milestones: Milestone[];
  /** Array of all issues */
  issues: Issue[];
  /** True until the first load settles. A later refresh never sets it again. */
  loadingProjects: boolean;
  /** Why the last load failed. Data already held stays in place. */
  loadError: string | null;

  // Project operations
  /** Re-read all project data from the database */
  loadProjects: () => Promise<void>;
  /** Load when nothing is held yet, or the stored data changed. Use this on page visits. */
  ensureLoaded: () => Promise<void>;
  /** Create a new project */
  addProject: (
    title: string,
    status: Project["status"],
    version: string,
    notes: string
  ) => Promise<void>;
  /** Update an existing project */
  updateProject: (id: number, updates: Partial<Project>) => Promise<void>;
  /** Delete a project and all associated data */
  deleteProject: (id: number) => Promise<void>;

  // Milestone operations
  /** Create a new milestone */
  addMilestone: (
    projectId: number,
    title: string,
    status: Milestone["status"],
    deadline: Date | undefined,
    budget: number
  ) => Promise<void>;
  /** Update an existing milestone */
  updateMilestone: (id: number, updates: Partial<Milestone>) => Promise<void>;
  /** Delete a milestone and all associated issues */
  deleteMilestone: (id: number) => Promise<void>;

  // Issue operations
  /** Create a new issue */
  addIssue: (
    milestoneId: number,
    title: string,
    label: string,
    dueDate: Date | undefined,
    description: string
  ) => Promise<void>;
  /** Update an existing issue */
  updateIssue: (id: number, updates: Partial<Issue>) => Promise<void>;
  /** Delete an issue */
  deleteIssue: (id: number) => Promise<void>;

  // Data getters with calculated fields
  /** Get project by ID with statistics */
  getProjectWithStats: (id: number) => ProjectWithStats | undefined;
  /** Get all projects with statistics */
  getAllProjectsWithStats: () => ProjectWithStats[];
  /** Get milestones for a project with progress */
  getMilestonesForProject: (projectId: number) => MilestoneWithProgress[];
  /** Get issues for a milestone */
  getIssuesForMilestone: (milestoneId: number) => Issue[];
  /** Get issues due within the next N days with project context */
  getUpcomingIssues: () => CategorizedUpcomingIssues;

  // Quick Link operations
  /** Add a new quick link to a project */
  addQuickLink: (projectId: number, quickLink: QuickLink) => Promise<void>;
  /** Update an existing quick link */
  updateQuickLink: (projectId: number, quickLink: QuickLink) => Promise<void>;
  /** Delete a quick link */
  deleteQuickLink: (projectId: number, quickLinkId: string) => Promise<void>;
}

/**
 * Projects Management Store
 *
 * @hook
 * @returns {ProjectsState} Project management state and operations
 */
export const useProjects = create<ProjectsState>((set, get) => {
  const loader = createStoreLoader(
    ["projects", "milestones", "issues"],
    () => Promise.all([db.projects.toArray(), db.milestones.toArray(), db.issues.toArray()]),
    ([projects, milestones, issues]) =>
      set({ projects, milestones, issues, loadingProjects: false, loadError: null }),
    (error) => {
      console.error("Failed to load projects:", error);
      set({ loadingProjects: false, loadError: loadErrorMessage(error) });
    }
  );

  return {
  // Initial state
  projects: [],
  milestones: [],
  issues: [],
  loadingProjects: true,
  loadError: null,

  /**
   * Load All Project Data
   */
  loadProjects: () => loader.load(),

  ensureLoaded: () => loader.ensure(),

  /**
   * Add New Project
   */
  addProject: async (title, status, version, notes) => {
    const now = new Date();
    const uid = crypto.randomUUID();
    const id = await db.projects.add({
      uid,
      title,
      status,
      version,
      notes,
      quickLinks: [],
      createdAt: now,
      updatedAt: now,
    });

    set((state) => ({
      projects: [
        ...state.projects,
        {
          id,
          uid,
          title,
          status,
          version,
          notes,
          quickLinks: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
  },

  /**
   * Update Project
   */
  updateProject: async (id, updates) => {
    const updatedData = { ...updates, updatedAt: new Date() };
    await db.projects.update(id, updatedData);

    set((state) => ({
      projects: state.projects.map((project) =>
        project.id === id ? { ...project, ...updatedData } : project
      ),
    }));
  },

  /**
   * Delete Project and Associated Data
   */
  deleteProject: async (id) => {
    let milestoneIds: number[] = [];
    const removedTasks = new Set<number>();
    const removedIssues = new Set<number>();
    await db.transaction(
      "rw",
      [
        db.projects,
        db.milestones,
        db.issues,
        db.tasks,
        db.taskAttachments,
        db.table("tasks"),
      ],
      async () => {
        const projectMilestones = await db.milestones
          .where("projectId").equals(id).toArray();
        milestoneIds = projectMilestones.map((milestone) => milestone.id!);
        const projectTasks = await db.tasks.where("projectId").equals(id).toArray();
        for (const task of projectTasks) {
          // Remove migration sources so a reload cannot recreate deleted tasks.
          if (task.legacyIssueUid) {
            const source = db.issues.where("uid").equals(task.legacyIssueUid);
            for (const issueId of await source.primaryKeys())
              removedIssues.add(issueId);
            await source.delete();
          }
          if (task.uid?.startsWith("old-task:"))
            await db.table("tasks")
              .filter((row) => `old-task:${row.uid}` === task.uid).delete();
          if (task.uid)
            await db.taskAttachments.where("taskUid").equals(task.uid).delete();
          removedTasks.add(task.id!);
        }
        await db.tasks.bulkDelete([...removedTasks]);
        await db.issues.where("milestoneId").anyOf(milestoneIds).delete();
        await db.milestones.where("projectId").equals(id).delete();
        await db.projects.delete(id);
      },
    );

    // Update state
    set((state) => ({
      projects: state.projects.filter((p) => p.id !== id),
      milestones: state.milestones.filter((m) => m.projectId !== id),
      issues: state.issues.filter(
        (i) => !milestoneIds.includes(i.milestoneId) && !removedIssues.has(i.id!),
      ),
    }));
    useTasks.setState((state) => ({
      tasks: state.tasks.filter((task) => !removedTasks.has(task.id!)),
    }));
  },

  /**
   * Add New Milestone
   */
  addMilestone: async (projectId, title, status, deadline, budget) => {
    const now = new Date();
    const milestoneData = {
      projectId,
      title,
      status,
      budget,
      createdAt: now,
      updatedAt: now,
      ...(deadline && { deadline }),
    };

    const id = await db.milestones.add(milestoneData);

    set((state) => ({
      milestones: [
        ...state.milestones,
        {
          id,
          projectId,
          title,
          status,
          deadline,
          budget,
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
  },

  /**
   * Update Milestone
   */
  updateMilestone: async (id, updates) => {
    const updatedData = { ...updates, updatedAt: new Date() };
    await db.milestones.update(id, updatedData);

    set((state) => ({
      milestones: state.milestones.map((milestone) =>
        milestone.id === id ? { ...milestone, ...updatedData } : milestone
      ),
    }));
  },

  /**
   * Delete Milestone and Associated Issues
   */
  deleteMilestone: async (id) => {
    // Delete all issues for this milestone
    await db.issues.where("milestoneId").equals(id).delete();

    // Delete the milestone
    await db.milestones.delete(id);

    // Update state
    set((state) => ({
      milestones: state.milestones.filter((m) => m.id !== id),
      issues: state.issues.filter((i) => i.milestoneId !== id),
    }));
  },

  /**
   * Add New Issue
   */
  addIssue: async (milestoneId, title, label, dueDate, description) => {
    const now = new Date();
    const issueData = {
      milestoneId,
      title,
      label,
      status: "Open" as "Open" | "Close",
      description,
      createdAt: now,
      updatedAt: now,
      ...(dueDate && { dueDate }),
    };

    const id = await db.issues.add(issueData);

    set((state) => ({
      issues: [
        ...state.issues,
        {
          id,
          milestoneId,
          title,
          label,
          dueDate,
          status: "Open" as "Open" | "Close",
          description,
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
  },
  /**
   * Update Issue
   */
  updateIssue: async (id, updates) => {
    const updatedData = { ...updates, updatedAt: new Date() };
    await db.issues.update(id, updatedData);

    set((state) => ({
      issues: state.issues.map((issue) =>
        issue.id === id ? { ...issue, ...updatedData } : issue
      ),
    }));
  },

  /**
   * Delete Issue
   */
  deleteIssue: async (id) => {
    await db.issues.delete(id);

    set((state) => ({
      issues: state.issues.filter((i) => i.id !== id),
    }));
  },

  /**
   * Get Project with Statistics
   */
  getProjectWithStats: (id) => {
    const state = get();
    const project = state.projects.find((p) => p.id === id);
    if (!project) return undefined;

    const milestones = state.getMilestonesForProject(id);
    const totalBudget = milestones.reduce((sum, m) => sum + m.budget, 0);

    const progress =
      milestones.length > 0
        ? milestones.reduce(
            (sum, m) =>
              sum +
              (m.status === "Closed" || m.status === "Paid" ? 100 : m.progress),
            0
          ) / milestones.length
        : 0;

    return {
      ...project,
      milestones,
      progress: Math.round(progress),
      totalBudget,
    };
  },

  /**
   * Get All Projects with Statistics
   */
  getAllProjectsWithStats: () => {
    const state = get();
    return state.projects.map(
      (project) => state.getProjectWithStats(project.id!)!
    );
  },

  /**
   * Get Milestones for Project with Progress
   */
  getMilestonesForProject: (projectId) => {
    const state = get();
    const milestones = state.milestones.filter(
      (m) => m.projectId === projectId
    );

    return milestones.map((milestone) => {
      const issues = state.issues.filter((i) => i.milestoneId === milestone.id);
      const completedIssues = issues.filter((i) => i.status === "Close").length;
      const totalIssues = issues.length;

      let progress =
        totalIssues > 0 ? Math.round((completedIssues / totalIssues) * 100) : 0;
      if (milestone.status === "Closed" || milestone.status === "Paid")
        progress = 100;

      return {
        ...milestone,
        progress,
        completedIssues,
        totalIssues,
      };
    });
  },

  /**
   * Get Issues for Milestone
   */
  getIssuesForMilestone: (milestoneId) => {
    const state = get();
    return state.issues.filter((i) => i.milestoneId === milestoneId);
  },

  /**
   * Get Upcoming Issues Categorized by Time Period
   *
   * Retrieves all open issues categorized by when they are due:
   * today, tomorrow, and within the next 7 days. Each category
   * includes milestone and project context for navigation.
   * Results within each category are sorted by due date (earliest first).
   *
   * @returns {CategorizedUpcomingIssues} Object with categorized issue arrays
   *
   * @example
   * ```typescript
   * const { today, tomorrow, next7days } = getUpcomingIssues();
   *
   * // Handle today's issues
   * if (today.length > 0) {
   *   console.log(`${today.length} issues due today`);
   * }
   * ```
   */
  getUpcomingIssues: () => {
    const state = get();

    // Get current date boundaries
    const now = new Date();

    // Today: start and end of today
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    // Tomorrow: start and end of tomorrow
    const tomorrowStart = new Date(now);
    tomorrowStart.setDate(now.getDate() + 1);
    tomorrowStart.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(now);
    tomorrowEnd.setDate(now.getDate() + 1);
    tomorrowEnd.setHours(23, 59, 59, 999);

    // Next 7 days: from day after tomorrow to 7 days from now
    const next7daysStart = new Date(now);
    next7daysStart.setDate(now.getDate() + 2);
    next7daysStart.setHours(0, 0, 0, 0);
    const next7daysEnd = new Date(now);
    next7daysEnd.setDate(now.getDate() + 7);
    next7daysEnd.setHours(23, 59, 59, 999);

    const categorizedIssues: CategorizedUpcomingIssues = {
      overdue: [],
      today: [],
      tomorrow: [],
      next7days: [],
    };

    for (const issue of state.issues) {
      // Only include open issues with due dates
      if (issue.dueDate && issue.status === "Open") {
        const dueDate = new Date(issue.dueDate);

        // Find milestone and project for this issue
        const milestone = state.milestones.find(
          (m) => m.id === issue.milestoneId
        );
        const project = milestone
          ? state.projects.find((p) => p.id === milestone.projectId)
          : undefined;

        if (milestone && project) {
          const issueWithContext = {
            ...issue,
            milestone,
            project,
          };

          // Categorize by due date
          if (dueDate < todayStart) {
            categorizedIssues.overdue.push(issueWithContext);
          } else if (dueDate >= todayStart && dueDate <= todayEnd) {
            categorizedIssues.today.push(issueWithContext);
          } else if (dueDate >= tomorrowStart && dueDate <= tomorrowEnd) {
            categorizedIssues.tomorrow.push(issueWithContext);
          } else if (dueDate >= next7daysStart && dueDate <= next7daysEnd) {
            categorizedIssues.next7days.push(issueWithContext);
          }
        }
      }
    }

    // Sort each category by due date (earliest first)
    const sortByDueDate = (a: Issue, b: Issue) =>
      new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime();

    categorizedIssues.today.sort(sortByDueDate);
    categorizedIssues.tomorrow.sort(sortByDueDate);
    categorizedIssues.next7days.sort(sortByDueDate);

    return categorizedIssues;
  },

  /**
   * Add a new quick link to a project
   */
  addQuickLink: async (projectId: number, quickLink: Omit<QuickLink, "id">) => {
    const project = get().projects.find((p) => p.id === projectId);
    if (project) {
      const newQuickLink = {
        id: String(project.quickLinks!.length + 1),
        ...quickLink,
      };
      const updatedQuickLinks = [...project.quickLinks!, newQuickLink];

      // Update database
      await db.projects.update(projectId, { quickLinks: updatedQuickLinks });

      // Update local state
      set((state) => ({
        projects: state.projects.map((p) =>
          p.id === projectId ? { ...p, quickLinks: updatedQuickLinks } : p
        ),
      }));
    }
  },

  /**
   * Update an existing quick link
   */
  updateQuickLink: async (projectId: number, quickLink: QuickLink) => {
    const project = get().projects.find((p) => p.id === projectId);
    if (project) {
      const updatedQuickLinks = project.quickLinks?.map((q) =>
        q.id === quickLink.id ? quickLink : q
      );

      // Update database
      await db.projects.update(projectId, { quickLinks: updatedQuickLinks });

      // Update local state
      set((state) => ({
        projects: state.projects.map((p) =>
          p.id === projectId ? { ...p, quickLinks: updatedQuickLinks } : p
        ),
      }));
    }
  },

  /**
   * Delete a quick link
   */
  deleteQuickLink: async (projectId: number, quickLinkId: string) => {
    const project = get().projects.find((p) => p.id === projectId);
    if (project) {
      const updatedQuickLinks = project.quickLinks?.filter(
        (q) => q.id !== quickLinkId
      );

      // Update database
      await db.projects.update(projectId, { quickLinks: updatedQuickLinks });

      // Update local state
      set((state) => ({
        projects: state.projects.map((p) =>
          p.id === projectId ? { ...p, quickLinks: updatedQuickLinks } : p
        ),
      }));
    }
  },
  };
});
