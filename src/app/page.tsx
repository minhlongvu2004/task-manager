import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ProjectsView, visibleCards, type ProjectsFilters } from "@/components/ProjectsView";
import { Sidebar } from "@/components/Sidebar";
import type { TeamCardProject } from "@/components/TeamCard";
import { filterByArchived } from "@/lib/domain/project-view";
import { localToday } from "@/lib/today";
import { getSessionUser } from "@/server/access";
import { listProjects } from "@/server/projects";
import { taskCounts } from "@/server/tasks";
import { listTeamMembers, listTeams } from "@/server/teams";

// cacheComponents: session and DB reads are request-time data, so they stream inside Suspense.
export default function ProjectsPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-zinc-500">Loading projects...</p>}>
      <ProjectsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectsContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const params = await searchParams;
  const teamParam = typeof params.team === "string" ? params.team : undefined;
  const onlyPending = params.pending === "1";
  const showArchived = params.archived === "1";

  const [teams, allProjects] = await Promise.all([listTeams(user), listProjects(user, { includeArchived: true })]);
  const projects = filterByArchived(allProjects, showArchived);
  const activeTeam = teams.find((t) => t.id === teamParam)?.id;
  const forTeam = typeof params.forTeam === "string" ? teams.find((t) => t.id === params.forTeam)?.id : undefined;
  const filters: ProjectsFilters = { team: activeTeam, pending: onlyPending, archived: showArchived };

  const withCounts: (TeamCardProject & { teamId: string })[] = await Promise.all(
    projects.map(async (p) => ({
      id: p.id,
      teamId: p.teamId,
      name: p.name,
      priority: p.priority,
      dueDate: p.dueDate,
      counts: await taskCounts(user, p.id),
    })),
  );

  const cards = await Promise.all(
    teams
      .filter((t) => !activeTeam || t.id === activeTeam)
      .map(async (team) => ({
        team,
        projects: withCounts.filter((p) => p.teamId === team.id), // already sorted by listProjects
        members: await listTeamMembers(user, team.id),
      })),
  );

  return (
    <ProjectsView
      base=""
      sidebar={<Sidebar showPeople={user.isWorkspaceOwner} />}
      teams={teams}
      cards={visibleCards(cards, filters)}
      filters={filters}
      today={localToday()}
      newProject={params.new === "project"}
      forTeam={forTeam}
    />
  );
}
