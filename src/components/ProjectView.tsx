import Link from "next/link";
import type { Priority } from "@/lib/domain/project-view";
import type { TaskStatus } from "@/lib/domain/status";
import { PriorityLabel } from "./PriorityLabel";
import { ProjectMenu } from "./ProjectMenu";
import { ProjectWorkspace } from "./ProjectWorkspace";
import { safeColor } from "./TeamCard";
import type { MemberItem, TaskItem } from "./TaskList";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type ProjectViewProject = {
  id: string;
  name: string;
  priority: Priority;
  dueDate: string | null; // YYYY-MM-DD
  archived: boolean;
};

/**
 * One project's screen, shared by the app (data from the server) and the browser demo (data from the
 * visitor's browser). `base` prefixes links: "" in the app, "/demo" in the demo.
 */
export function ProjectView({
  base,
  sidebar,
  project,
  team,
  counts,
  tasks,
  members,
  active,
  today,
  showTrash = true,
}: {
  base: string;
  sidebar: React.ReactNode;
  project: ProjectViewProject;
  team: { name: string; color: string | null } | undefined;
  counts: Record<TaskStatus, number>;
  tasks: TaskItem[];
  members: MemberItem[];
  active: TaskStatus;
  today: string;
  /** The demo has no Trash page; deleted tasks can still be brought back with Undo. */
  showTrash?: boolean;
}) {
  const color = safeColor(team?.color ?? null);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const due = project.dueDate ? project.dueDate.split("-").map(Number) : null;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 sm:flex-row">
      {sidebar}
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pb-8 sm:px-7">
        <Link href={`${base}/`} className="inline-block py-3 text-sm text-zinc-500 hover:text-zinc-800">
          &larr; Projects
        </Link>
        <header
          className="mb-4 rounded-2xl border border-zinc-200 px-[18px] py-4"
          style={{ background: `color-mix(in srgb, ${color} 12%, white)` }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold leading-tight">{project.name}</h1>
            <PriorityLabel priority={project.priority} className="" />
            {project.archived && (
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-600">ARCHIVED</span>
            )}
            <div className="ml-auto flex items-center gap-3">
              <ProjectMenu project={project} />
              {showTrash && (
                <Link href={`${base}/projects/${project.id}/trash`} className="text-xs text-zinc-500 hover:text-zinc-800">
                  Trash
                </Link>
              )}
            </div>
          </div>
          <p className="mt-1.5 text-xs text-zinc-600">
            {[team?.name, due ? `Due ${MONTHS[due[1] - 1]} ${due[2]}` : null, `${total} ${total === 1 ? "task" : "tasks"}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </header>
        <ProjectWorkspace projectId={project.id} tasks={tasks} counts={counts} active={active} members={members} today={today} />
      </main>
    </div>
  );
}
