"use client";
import { useState } from "react";
import { Check, MessageSquare, RotateCcw } from "lucide-react";
import { submitReview } from "@/actions/work";
import { ActionForm, Area } from "./ui";

/** Approve, request a revision, or leave feedback. */
export function Review({ taskId, fileId, canApprove, canComment }: { taskId?: string; fileId?: string; canApprove: boolean; canComment: boolean }) {
  const [mode, set] = useState<"approved" | "revision" | "feedback" | null>(null);
  const b = (m: typeof mode) => ({ type: "button" as const, "aria-pressed": mode === m, onClick: () => set(mode === m ? null : m) });
  if (!canApprove && !canComment) return null;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {canApprove && <button {...b("approved")} className="btn btn-main"><Check size={17} />Approve</button>}
        {canApprove && <button {...b("revision")} className={`btn ${mode === "revision" ? "!bg-wash" : ""}`}><RotateCcw size={16} />Request revision</button>}
        {canComment && <button {...b("feedback")} className={`btn ${mode === "feedback" ? "!bg-wash" : ""}`}><MessageSquare size={16} />Leave feedback</button>}
      </div>
      {mode && <div className="mt-4"><ActionForm key={mode} action={submitReview} hidden={{ task_id: taskId, file_id: fileId, decision: mode }} cancel={() => set(null)} onDone={() => set(null)} submit={{ approved: "Confirm approval", revision: "Send revision request", feedback: "Send feedback" }[mode]}>
        <Area label={{ approved: "Add a note (optional)", revision: "What should change?", feedback: "Your feedback" }[mode]} name="note" />
      </ActionForm></div>}
    </div>
  );
}
