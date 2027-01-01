export type Role = "super_admin" | "team" | "client";
export type Status = "not_started" | "upcoming" | "in_progress" | "under_review" | "awaiting_approval" | "revision_required" | "completed" | "on_hold";
export type Priority = "low" | "medium" | "high" | "urgent";
export type Agency = { id: string; name: string; website: string | null; email: string | null; logo_path: string | null; timezone: string; is_demo: boolean };
export type Profile = { id: string; user_id: string | null; agency_id: string; client_id: string | null; role: Role; full_name: string; email: string; title: string | null; active: boolean; muted: string[] };
export type Client = { id: string; agency_id: string; slug: string; company: string; contact_name: string; contact_email: string; logo_path: string | null; manager_id: string | null; portal_active: boolean; can_approve: boolean; can_comment: boolean; can_download: boolean; can_see_reports: boolean; last_activity_at: string; created_at: string };
export type Project = { id: string; client_id: string; name: string; description: string | null; category: string | null; status: "planning" | "active" | "on_hold" | "completed"; start_date: string; due_date: string; manager_id: string | null };
export type Milestone = { id: string; client_id: string; project_id: string; title: string; due_date: string; completed_on: string | null; position: number };
export type Task = { id: string; client_id: string; project_id: string; milestone_id: string | null; title: string; description: string | null; category: string | null; priority: Priority; status: Status; start_date: string | null; due_date: string | null; assignee_id: string | null; completed_at: string | null; created_at: string; updated_at: string; overdue: boolean };
export type Stat = { project_id: string; client_id: string; status: Project["status"]; total: number; completed: number; ongoing: number; upcoming: number; awaiting: number; overdue: number; progress: number };
export type FileRow = { id: string; client_id: string; project_id: string | null; task_id: string | null; update_id: string | null; name: string; description: string | null; category: string; mime: string | null; size: number | null; storage_path: string | null; external_url: string | null; approval: "not_needed" | "pending" | "approved" | "revision"; uploaded_by: string | null; created_at: string };
export type Comment = { id: string; client_id: string; task_id: string | null; update_id: string | null; file_id: string | null; author_id: string | null; body: string; created_at: string };

export const STATUS: Record<Status, string> = { not_started: "Not started", upcoming: "Upcoming", in_progress: "In progress", under_review: "Under review", awaiting_approval: "Awaiting client approval", revision_required: "Revision required", completed: "Completed", on_hold: "On hold" };
export const PRIORITY: Record<Priority, string> = { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" };
export const PROJECT_STATUS = { planning: "Planning", active: "Active", on_hold: "On hold", completed: "Completed" } as const;
export const UPDATE_KIND: Record<string, string> = { completed: "Work completed", current: "Current activity", development: "New development", blocker: "Blocker", upcoming: "Coming up", announcement: "Announcement" };
export const EVENT_KIND: Record<string, string> = { meeting: "Meeting", launch: "Campaign launch", delivery: "Delivery", deadline: "Deadline", activity: "Planned activity" };
export const FILE_CATEGORIES = ["3D renders", "Images", "Videos", "Design files", "Presentations", "Reports", "Documents", "Marketing creatives", "Website designs", "Website links", "Final deliverables"];
export const NOTIFY_KINDS: { key: string; label: string; who: "client" | "staff" }[] = [
  { key: "new_task", label: "New tasks", who: "client" }, { key: "task_status", label: "Task status changes", who: "client" },
  { key: "new_deliverable", label: "New files", who: "client" }, { key: "deadline", label: "Upcoming deadlines", who: "client" },
  { key: "new_update", label: "Project updates", who: "client" }, { key: "approval_request", label: "Approval requests", who: "client" },
  { key: "agency_response", label: "Replies from the agency", who: "client" },
  { key: "client_review", label: "Client approvals and revisions", who: "staff" }, { key: "client_message", label: "Client messages and comments", who: "staff" },
  { key: "assigned", label: "Tasks assigned to me", who: "staff" }, { key: "deadline", label: "Upcoming deadlines", who: "staff" },
];
