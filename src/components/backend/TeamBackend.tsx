"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import {
  addMemberAction,
  createProjectAction,
  createTeamAction,
  deleteTeamAction,
  removeMemberAction,
  setProjectArchivedAction,
  updateProjectAction,
  type ActionResult,
} from "@/app/actions/teams";
import type { Priority } from "@/lib/domain/project-view";

type Member = { id: string; email: string; name: string | null };

/**
 * Where team and project changes go, plus the base path for links ("" in the real app, "/demo" in
 * the browser demo) and how to refresh the page after a change. The real app uses its server actions
 * and router.refresh() (the default); the demo provides its own implementation.
 */
export type TeamBackend = {
  base: string;
  refresh?: () => void;
  createTeam: (input: { name: string; color: string }) => Promise<ActionResult<{ id: string }>>;
  addMember: (teamId: string, email: string) => Promise<ActionResult<{ member: Member }>>;
  removeMember: (teamId: string, userId: string) => Promise<ActionResult>;
  deleteTeam: (teamId: string) => Promise<ActionResult>;
  createProject: (input: { teamId: string; name: string; priority: Priority; dueDate: string }) => Promise<ActionResult<{ id: string }>>;
  updateProject: (projectId: string, patch: { name: string; priority: Priority; dueDate: string }) => Promise<ActionResult>;
  setProjectArchived: (projectId: string, archived: boolean) => Promise<ActionResult>;
};

const serverTeams: TeamBackend = {
  base: "",
  createTeam: (input) => createTeamAction(input),
  addMember: (teamId, email) => addMemberAction(teamId, email),
  removeMember: (teamId, userId) => removeMemberAction(teamId, userId),
  deleteTeam: (teamId) => deleteTeamAction(teamId),
  createProject: (input) => createProjectAction(input),
  updateProject: (projectId, patch) => updateProjectAction(projectId, patch),
  setProjectArchived: (projectId, archived) => setProjectArchivedAction(projectId, archived),
};

const TeamBackendContext = createContext<TeamBackend>(serverTeams);

export function TeamBackendProvider({ value, children }: { value: TeamBackend; children: React.ReactNode }) {
  return <TeamBackendContext.Provider value={value}>{children}</TeamBackendContext.Provider>;
}

/** The backend plus a `refresh` that always exists (router.refresh() unless the backend brings its own). */
export function useTeamBackend(): TeamBackend & { refresh: () => void } {
  const backend = useContext(TeamBackendContext);
  const router = useRouter();
  return { ...backend, refresh: backend.refresh ?? (() => router.refresh()) };
}
