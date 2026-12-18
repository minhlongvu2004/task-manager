"use client";
import { useSearchParams } from "next/navigation";
import { ProjectsView, visibleCards, type ProjectsFilters } from "@/components/ProjectsView";
import { browserToday } from "@/lib/demo/browser";
import { projectCounts, teamMembers, visibleProjects, visibleTeams } from "@/lib/demo/store";
import { useDemoState } from "./DemoBackends";
import { DemoSidebar } from "./DemoSidebar";

/** The demo's Projects screen: the app's own view, fed from the in-browser store. */
export function DemoProjects() {
  const state = useDemoState();
  const params = useSearchParams();
  if (!state) return <p className="p-8 text-sm text-zinc-500">Loading demo...</p>;

  const teams = visibleTeams(state);
  const teamParam = params.get("team") ?? undefined;
  const activeTeam = teams.find((t) => t.id === teamParam)?.id;
  const forTeamParam = params.get("forTeam");
  const forTeam = forTeamParam ? teams.find((t) => t.id === forTeamParam)?.id : undefined;
  const filters: ProjectsFilters = {
    team: activeTeam,
    pending: params.get("pending") === "1",
    archived: params.get("archived") === "1",
  };

  const projects = visibleProjects(state, { archived: filters.archived });
  const cards = teams
    .filter((t) => !activeTeam || t.id === activeTeam)
    .map((team) => ({
      team,
      projects: projects
        .filter((p) => p.teamId === team.id)
        .map((p) => ({ id: p.id, name: p.name, priority: p.priority, dueDate: p.dueDate, counts: projectCounts(state, p.id) })),
      members: teamMembers(state, team.id),
    }));

  return (
    <ProjectsView
      base="/demo"
      sidebar={<DemoSidebar />}
      teams={teams}
      cards={visibleCards(cards, filters)}
      filters={filters}
      today={browserToday()}
      newProject={params.get("new") === "project"}
      forTeam={forTeam}
    />
  );
}
