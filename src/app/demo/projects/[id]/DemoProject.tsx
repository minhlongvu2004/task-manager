"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ProjectView } from "@/components/ProjectView";
import { resolveTab } from "@/lib/domain/project-view";
import { browserToday } from "@/lib/demo/browser";
import { getProject, listTasks, projectCounts, teamMembers } from "@/lib/demo/store";
import { useDemoState } from "../../DemoBackends";
import { DemoSidebar } from "../../DemoSidebar";

/** The demo's project screen: the app's own view, fed from the in-browser store. */
export function DemoProject() {
  const state = useDemoState();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  if (!state) return <p className="p-8 text-sm text-zinc-500">Loading demo...</p>;

  const project = getProject(state, id);
  if (!project) {
    return (
      <div className="p-8 text-sm text-zinc-600">
        This project isn&apos;t in your demo (it may have been reset).{" "}
        <Link href="/demo" className="font-medium text-indigo-700 underline">
          Back to projects
        </Link>
      </div>
    );
  }

  const active = resolveTab(params.get("tab") ?? undefined);
  const team = state.teams.find((t) => t.id === project.teamId);
  const tasks = listTasks(state, id, active).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    ownerId: t.ownerId,
    dueDate: t.dueDate,
    stuckReason: t.stuckReason,
  }));
  const members = teamMembers(state, project.teamId).map((m) => ({ id: m.id, label: m.name.trim() || m.email }));

  return (
    <ProjectView
      base="/demo"
      sidebar={<DemoSidebar />}
      project={{ id, name: project.name, priority: project.priority, dueDate: project.dueDate, archived: project.state === "archived" }}
      team={team}
      counts={projectCounts(state, id)}
      tasks={tasks}
      members={members}
      active={active}
      today={browserToday()}
      showTrash={false}
    />
  );
}
