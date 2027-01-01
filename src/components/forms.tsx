import { Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import { clients, opts, projects, team } from "@/lib/data";
import { clock, dayIn } from "@/lib/format";
import { EVENT_KIND, PRIORITY, PROJECT_STATUS, STATUS, UPDATE_KIND, type Agency, type Client, type Milestone, type Project, type Task } from "@/lib/types";
import * as W from "@/actions/work";
import { Act, Area, Field, FormDialog, Pick } from "./ui";
import { LogoUpload, Upload } from "./upload";

const from = (r: Record<string, string>) => Object.entries(r).map(([value, label]) => ({ value, label }));
const edit = "icon-btn";
const gone = "This cannot be undone.";

/** Projects to choose from, with the client's name in front when several clients are in view. */
export async function projectOptions(clientId?: string) {
  const [ps, cs] = await Promise.all([projects(clientId), clients()]); const name = new Map(cs.map((c) => [c.id, c.company]));
  return ps.map((p) => ({ value: p.id, label: clientId ? p.name : `${name.get(p.client_id)}: ${p.name}` }));
}
export async function ClientForm({ client }: { client?: Client }) {
  return (
    <FormDialog title={client ? "Edit client" : "New client"} trigger={client ? <><Pencil size={16} />Edit client</> : <><Plus size={18} />New client</>} className={client ? "btn" : "btn btn-main"} action={W.saveClient} submit={client ? "Save client" : "Create client"} hidden={{ id: client?.id }}>
      <Field label="Company name" name="company" defaultValue={client?.company} required />
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Contact person" name="contact_name" defaultValue={client?.contact_name} /><Field label="Email address" name="contact_email" type="email" defaultValue={client?.contact_email} /></div>
      <Pick label="Account manager" name="manager_id" options={opts(await team())} empty="No one yet" defaultValue={client?.manager_id ?? ""} />
      <Field label="Portal address" name="slug" defaultValue={client?.slug} placeholder="company-name" hint={client ? "Changing this breaks the old portal address." : "Leave empty to use the company name."} />
      <LogoUpload defaultPath={client?.logo_path} label="Client logo" />
    </FormDialog>
  );
}
export async function ProjectForm({ project, clientId, tz, quiet }: { project?: Project; clientId?: string; tz: string; quiet?: boolean }) {
  const [t, c] = await Promise.all([team(), clients()]);
  return (
    <FormDialog title={project ? "Edit project" : "New project"} trigger={project ? <><Pencil size={16} />Edit project</> : <><Plus size={18} />New project</>} className={project || quiet ? "btn" : "btn btn-main"} action={W.saveProject} submit={project ? "Save project" : "Create project"} hidden={{ id: project?.id, ...(project || clientId ? { client_id: project?.client_id ?? clientId } : {}) }}>
      {!project && !clientId && <Pick label="Client" name="client_id" options={opts(c)} empty="Choose a client" />}
      <Field label="Project name" name="name" defaultValue={project?.name} />
      <Area label="Description" name="description" defaultValue={project?.description ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" name="start_date" type="date" defaultValue={project?.start_date ?? dayIn(tz)} /><Field label="Expected completion" name="due_date" type="date" defaultValue={project?.due_date} />
        <Field label="Category" name="category" defaultValue={project?.category ?? ""} placeholder="3D Motion Renders" /><Pick label="Status" name="status" options={from(PROJECT_STATUS)} defaultValue={project?.status ?? "active"} />
      </div>
      <Pick label="Project manager" name="manager_id" options={opts(t)} empty="No one yet" defaultValue={project?.manager_id ?? ""} />
      {!project && <Area label="Milestones" name="milestones" hint="One per line. Dates are spread evenly and you can change them later." defaultValue={"Research and planning\nDesign\nProduction\nTesting and quality check\nFinal delivery"} />}
    </FormDialog>
  );
}
export async function TaskForm({ task, clientId, projectId, tz, compact }: { task?: Task; clientId?: string; projectId?: string; tz: string; compact?: boolean }) {
  const [t, p] = await Promise.all([team(), projectOptions(task?.client_id ?? clientId)]);
  if (!p.length) return null;
  return (
    <FormDialog title={task ? "Edit task" : "New task"} trigger={task ? <><Pencil size={16} />Edit</> : <><Plus size={18} />New task</>} className={task ? "btn btn-sm" : compact ? "btn btn-sm" : "btn btn-main"} action={W.saveTask} submit={task ? "Save task" : "Add task"} hidden={{ id: task?.id }}>
      <Field label="Task title" name="title" defaultValue={task?.title} />
      <Area label="Description" name="description" defaultValue={task?.description ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Pick label="Project" name="project_id" options={p} empty="Choose a project" defaultValue={task?.project_id ?? projectId ?? ""} /><Field label="Category" name="category" defaultValue={task?.category ?? ""} />
        <Pick label="Status" name="status" options={from(STATUS)} defaultValue={task?.status ?? "not_started"} /><Pick label="Priority" name="priority" options={from(PRIORITY)} defaultValue={task?.priority ?? "medium"} />
        <Field label="Start date" name="start_date" type="date" defaultValue={task ? task.start_date ?? "" : dayIn(tz)} /><Field label="Due date" name="due_date" type="date" defaultValue={task?.due_date ?? ""} />
      </div>
      <Pick label="Assigned to" name="assignee_id" options={opts(t)} empty="No one yet" defaultValue={task?.assignee_id ?? ""} />
    </FormDialog>
  );
}
export const MilestoneForm = ({ milestone, projectId }: { milestone?: Milestone; projectId: string }) => (
  <FormDialog title={milestone ? "Edit milestone" : "New milestone"} trigger={milestone ? <Pencil size={16} /> : <><Plus size={16} />Add milestone</>} label={milestone ? `Edit ${milestone.title}` : undefined} className={milestone ? edit : "btn btn-sm"} action={W.saveMilestone} submit={milestone ? "Save milestone" : "Add milestone"} hidden={{ id: milestone?.id, project_id: projectId }}>
    <Field label="Title" name="title" defaultValue={milestone?.title} /><Field label="Due date" name="due_date" type="date" defaultValue={milestone?.due_date} />
  </FormDialog>
);
/** Client picker when none is fixed, otherwise a hidden value. */
async function pickClient(clientId?: string) { return clientId ? null : <Pick label="Client" name="client_id" options={opts(await clients())} empty="Choose a client" />; }
export type UpdateRow = { id: string; client_id: string; project_id: string | null; kind: string; title: string; body: string; author_id: string | null; created_at: string };
export async function UpdateForm({ update, clientId }: { update?: UpdateRow; clientId?: string }) {
  const cid = update?.client_id ?? clientId;
  return (
    <FormDialog title={update ? "Edit update" : "Post an update"} trigger={update ? <Pencil size={16} /> : <><Plus size={18} />Post update</>} label={update ? "Edit update" : undefined} className={update ? edit : "btn btn-main"} action={W.saveUpdate} submit={update ? "Save update" : "Publish update"} hidden={{ id: update?.id, ...(cid ? { client_id: cid } : {}) }}>
      {await pickClient(cid)}
      <Pick label="Type" name="kind" options={from(UPDATE_KIND)} defaultValue={update?.kind ?? "completed"} />
      <Field label="Title" name="title" defaultValue={update?.title} /><Area label="What happened" name="body" rows={6} defaultValue={update?.body} />
      {cid && <Pick label="Related project" name="project_id" options={await projectOptions(cid)} empty="Whole account" defaultValue={update?.project_id ?? ""} />}
      {!update && <Field label="Link to attach" name="link" type="url" placeholder="https://" hint="Optional. Add files from the update after publishing." />}
    </FormDialog>
  );
}
export type EventRow = { id: string; client_id: string; project_id: string | null; title: string; kind: string; starts_at: string; link: string | null; notes: string | null };
export async function EventForm({ event, clientId, agency }: { event?: EventRow; clientId?: string; agency: Agency }) {
  const cid = event?.client_id ?? clientId; const time = event ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: agency.timezone }).format(new Date(event.starts_at)) : "11:00";
  return (
    <FormDialog title={event ? "Edit event" : "New event"} trigger={event ? <Pencil size={16} /> : <><Plus size={18} />New event</>} label={event ? `Edit ${event.title}, ${clock(event.starts_at, agency.timezone)}` : undefined} className={event ? edit : "btn btn-main"} action={W.saveEvent} submit={event ? "Save event" : "Add event"} hidden={{ id: event?.id, ...(cid ? { client_id: cid } : {}) }}>
      {await pickClient(cid)}
      <Field label="Title" name="title" defaultValue={event?.title} /><Pick label="Type" name="kind" options={from(EVENT_KIND)} defaultValue={event?.kind ?? "meeting"} />
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Date" name="date" type="date" defaultValue={event ? dayIn(agency.timezone, event.starts_at) : ""} /><Field label="Time" name="time" type="time" defaultValue={time} hint={`${agency.timezone.replace("_", " ")} time`} /></div>
      {cid && <Pick label="Related project" name="project_id" options={await projectOptions(cid)} empty="Whole account" defaultValue={event?.project_id ?? ""} />}
      <Field label="Meeting link" name="link" type="url" placeholder="https://" defaultValue={event?.link ?? ""} /><Area label="Notes for the client" name="notes" defaultValue={event?.notes ?? ""} />
    </FormDialog>
  );
}
export async function FileForm({ clientId, projectId, taskId, updateId, small, quiet }: { quiet?: boolean; clientId?: string; projectId?: string; taskId?: string; updateId?: string; small?: boolean }) {
  const [c, p] = await Promise.all([clients(), projects(clientId)]);
  return <Upload clients={opts(c)} projects={p.map((x) => ({ value: x.id, label: x.name, client: x.client_id }))} fixed={{ clientId, projectId, taskId, updateId }} className={small ? "btn btn-sm" : quiet ? "btn" : "btn btn-main"} trigger={small ? <><Paperclip size={15} />Attach</> : <><Plus size={18} />Share a file</>} />;
}
export const Delete = ({ what, name, run, body, text }: { what: string; name: string; run: Parameters<typeof Act>[0]["run"]; body?: string; text?: boolean }) => <Act run={run} className={text ? "btn btn-bad" : "icon-btn hover:!text-bad"} label={text ? undefined : `Delete ${name}`} confirm={{ title: `Delete this ${what}?`, body: `"${name}" will be removed. ${body ?? gone}`, yes: `Delete ${what}` }}><Trash2 size={16} />{text && `Delete ${what}`}</Act>;
