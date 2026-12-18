"use client";
import { useSyncExternalStore } from "react";
import { TaskBackendProvider, type TaskBackend } from "@/components/backend/TaskBackend";
import { TeamBackendProvider, type TeamBackend } from "@/components/backend/TeamBackend";
import type { TaskStatus } from "@/lib/domain/status";
import { apply, getServerSnapshot, getSnapshot, subscribe } from "@/lib/demo/browser";
import * as store from "@/lib/demo/store";

/** The demo's data, read from the browser; null while rendering on the server. */
export function useDemoState(): store.DemoState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Turns a store result into the { ok, ... } shape the shared components expect from server actions. */
function done<T, E extends object>(r: store.DemoResult<T>, extra: (v: T) => E) {
  return Promise.resolve(r.ok ? ({ ok: true as const, ...extra(r.value) }) : ({ ok: false as const, error: r.error }));
}
const nothing = () => ({});

const demoTasks: TaskBackend = {
  createTask: (projectId, input) => done(apply((s) => store.createTask(s, projectId, input)), nothing),
  updateTask: (taskId, patch) =>
    done(
      apply((s) =>
        store.updateTask(s, taskId, {
          title: typeof patch.title === "string" ? patch.title : undefined,
          ownerId: patch.ownerId === undefined ? undefined : ((patch.ownerId as string | null) || null),
          status: patch.status as TaskStatus | undefined,
          dueDate: patch.dueDate === undefined ? undefined : ((patch.dueDate as string | null) || null),
          stuckReason: typeof patch.stuckReason === "string" ? patch.stuckReason : undefined,
        }),
      ),
      nothing,
    ),
  deleteTask: (taskId) => done(apply((s) => store.deleteTask(s, taskId)), nothing),
  restoreTask: (taskId) => done(apply((s) => store.restoreTask(s, taskId)), nothing),
};

const demoTeams: TeamBackend = {
  base: "/demo",
  refresh: () => {}, // the store already re-rendered every page that reads it
  createTeam: (input) => done(apply((s) => store.createTeam(s, input)), (t) => ({ id: t.id })),
  addMember: (teamId) =>
    done(apply((s) => store.addMember(s, teamId)), (m) => ({ member: { id: m.id, email: m.email, name: m.name } })),
  removeMember: (teamId, userId) => done(apply((s) => store.removeMember(s, teamId, userId)), nothing),
  deleteTeam: (teamId) => done(apply((s) => store.deleteTeam(s, teamId)), nothing),
  createProject: (input) =>
    done(apply((s) => store.createProject(s, { ...input, dueDate: input.dueDate || null })), (p) => ({ id: p.id })),
  updateProject: (projectId, patch) =>
    done(apply((s) => store.updateProject(s, projectId, { ...patch, dueDate: patch.dueDate || null })), nothing),
  setProjectArchived: (projectId, archived) => done(apply((s) => store.setProjectArchived(s, projectId, archived)), nothing),
};

/** Points every shared component inside the demo at the in-browser store instead of the server. */
export function DemoBackends({ children }: { children: React.ReactNode }) {
  return (
    <TaskBackendProvider value={demoTasks}>
      <TeamBackendProvider value={demoTeams}>{children}</TeamBackendProvider>
    </TaskBackendProvider>
  );
}
