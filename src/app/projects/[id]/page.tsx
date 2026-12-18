import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ProjectView } from "@/components/ProjectView";
import { Sidebar } from "@/components/Sidebar";
import type { TaskItem } from "@/components/TaskList";
import { resolveTab } from "@/lib/domain/project-view";
import { localToday } from "@/lib/today";
import { getSessionUser } from "@/server/access";
import { NotFoundError } from "@/server/errors";
import { getProject } from "@/server/projects";
import { listTasks, taskCounts } from "@/server/tasks";
import { listTeamMembers, listTeams } from "@/server/teams";

export default function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-zinc-500">Loading project...</p>}>
      <ProjectContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectContent({ params, searchParams }: Pick<PageProps<"/projects/[id]">, "params" | "searchParams">) {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const { id } = await params;
  const query = await searchParams;
  const active = resolveTab(typeof query.tab === "string" ? query.tab : undefined);

  let project;
  try {
    project = await getProject(user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound(); // non-members see "not found", never the data
    throw e;
  }

  const [counts, rows, members, teams] = await Promise.all([
    taskCounts(user, id),
    listTasks(user, id, active),
    listTeamMembers(user, project.teamId),
    listTeams(user),
  ]);
  const team = teams.find((t) => t.id === project.teamId);

  // Drizzle rows carry Date objects; the client gets plain strings only.
  const items: TaskItem[] = rows.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    ownerId: t.ownerId,
    dueDate: t.dueDate,
    stuckReason: t.stuckReason,
  }));
  const memberItems = members.map((m) => ({ id: m.id, label: m.name?.trim() || m.email }));
  return (
    <ProjectView
      base=""
      sidebar={<Sidebar showPeople={user.isWorkspaceOwner} />}
      project={{
        id,
        name: project.name,
        priority: project.priority,
        dueDate: project.dueDate,
        archived: project.state === "archived",
      }}
      team={team}
      counts={counts}
      tasks={items}
      members={memberItems}
      active={active}
      today={localToday()}
    />
  );
}
