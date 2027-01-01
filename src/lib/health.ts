import type { Tone } from "@/components/bits";
import type { Stat } from "./types";
export const health = (s: Stat[]): { key: string; label: string; tone: Tone } => !s.length ? { key: "none", label: "No projects", tone: "grey" } : s.every((x) => x.status === "completed") ? { key: "done", label: "All completed", tone: "green" } : s.some((x) => x.overdue) ? { key: "attention", label: "Has overdue work", tone: "red" } : s.some((x) => x.awaiting) ? { key: "waiting", label: "Waiting for client", tone: "lime" } : { key: "track", label: "On track", tone: "blue" };
