import Link from "next/link";
import { KeyboardNav } from "./KeyboardNav";
import type { TeamMember } from "./MembersPanel";
import { NewProjectDialog } from "./NewProjectDialog";
import { NewTeamButton } from "./NewTeamDialog";
import { TeamCard, type TeamCardProject, type TeamCardTeam } from "./TeamCard";

export type ProjectsFilters = { team?: string; pending: boolean; archived: boolean };
export type ProjectsCard = { team: TeamCardTeam; projects: TeamCardProject[]; members: TeamMember[] };

/** The Projects screen's URL for a set of filters, under `base` ("" in the app, "/demo" in the demo). */
export function projectsHref(base: string, f: ProjectsFilters, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams();
  if (f.team) q.set("team", f.team);
  if (f.pending) q.set("pending", "1");
  if (f.archived) q.set("archived", "1");
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  const s = q.toString();
  return s ? `${base}/?${s}` : `${base}/`;
}

/** Narrows the team cards to what the filters ask for (the cards' projects are already archived-filtered). */
export function visibleCards(cards: ProjectsCard[], f: ProjectsFilters): ProjectsCard[] {
  const shown = cards
    .filter((c) => !f.team || c.team.id === f.team)
    .map((c) => ({ ...c, projects: c.projects.filter((p) => !f.pending || p.counts.pending > 0) }));
  return f.pending || f.archived ? shown.filter((c) => c.projects.length > 0) : shown;
}

const chip = "rounded-md border px-2.5 py-1 text-sm";
const chipOff = `${chip} border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-50`;
const chipOn = `${chip} border-indigo-300 bg-indigo-50 font-medium text-indigo-700`;

/**
 * The Projects screen, shared by the app (data from the server) and the browser demo (data from the
 * visitor's browser). `cards` are already narrowed by visibleCards; `teams` are all the user's teams.
 */
export function ProjectsView({
  base,
  sidebar,
  teams,
  cards,
  filters,
  today,
  newProject,
  forTeam,
}: {
  base: string;
  sidebar: React.ReactNode;
  teams: TeamCardTeam[];
  cards: ProjectsCard[];
  filters: ProjectsFilters;
  today: string;
  /** True when the New project dialog is open (`?new=project`). */
  newProject: boolean;
  forTeam?: string;
}) {
  const href = (f: ProjectsFilters, extra?: Record<string, string>) => projectsHref(base, f, extra);
  const activeTeam = filters.team;
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 sm:flex-row">
      {sidebar}
      <main className="mx-auto w-full max-w-[980px] flex-1 px-4 pb-8 sm:px-7">
        <div className="flex flex-wrap items-center gap-2.5 py-4">
          <h1 className="flex-1 text-lg font-bold">Projects</h1>
          <Link href={href({ ...filters, team: undefined })} className={activeTeam ? chipOff : chipOn}>
            All teams
          </Link>
          {teams.map((t) => (
            <Link key={t.id} href={href({ ...filters, team: t.id })} className={activeTeam === t.id ? chipOn : chipOff}>
              {t.name}
            </Link>
          ))}
          <Link href={href({ ...filters, pending: !filters.pending })} className={filters.pending ? chipOn : chipOff}>
            Has Pending
          </Link>
          <Link href={href({ ...filters, archived: !filters.archived })} className={filters.archived ? chipOn : chipOff}>
            Archived
          </Link>
          <NewTeamButton className={`${chipOff} font-medium`} />
          <Link
            href={href(filters, { new: "project" })}
            className="rounded-md bg-indigo-700 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            + New
          </Link>
        </div>

        {teams.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-zinc-600">
            No teams yet
          </p>
        ) : cards.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-zinc-600">
            {filters.archived ? "No archived projects" : "No projects with pending tasks"}
          </p>
        ) : (
          cards.map((c) => (
            <TeamCard
              key={c.team.id}
              team={c.team}
              projects={c.projects}
              today={today}
              memberCount={c.members.length}
              members={c.members}
              archived={filters.archived}
              newProjectHref={href(filters, { new: "project", forTeam: c.team.id })}
              hrefBase={base}
            />
          ))
        )}
        <KeyboardNav />
        {newProject && teams.length > 0 && (
          <NewProjectDialog teams={teams.map((t) => ({ id: t.id, name: t.name }))} defaultTeamId={forTeam ?? activeTeam} />
        )}
      </main>
    </div>
  );
}
