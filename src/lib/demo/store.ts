/*
 * The in-browser demo's data. Nothing here touches the server or the database: the demo keeps a
 * DemoState in the visitor's browser (sessionStorage), and every change goes through these pure
 * functions, which return a new state and never modify the one they were given.
 *
 * The task rules are the real app's (src/lib/domain/task-rules.ts), so the demo behaves like the
 * product. On top of that the demo has limits: a few teams, projects and tasks, and no inviting.
 */
import { countsByStatus, sortProjects, sortTasks, type Priority } from "@/lib/domain/project-view";
import { STATUS_ORDER, type TaskStatus } from "@/lib/domain/status";
import { newTaskState, setOwner, setStatus, validateTitle, type RuleResult, type TaskState } from "@/lib/domain/task-rules";

export const DEMO_LIMITS = { teams: 3, projects: 5, tasks: 50 } as const;

export type DemoPerson = { id: string; email: string; name: string };
export type DemoTeam = { id: string; name: string; color: string };
export type DemoProject = {
  id: string;
  teamId: string;
  name: string;
  priority: Priority;
  dueDate: string | null; // YYYY-MM-DD
  state: "active" | "archived";
};
export type DemoTask = {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  ownerId: string | null;
  dueDate: string | null; // YYYY-MM-DD
  stuckReason: string | null;
  createdAt: string; // ISO timestamp
  deletedAt: string | null; // ISO timestamp; set while in the trash
};
export type DemoState = {
  version: 1;
  meId: string;
  people: DemoPerson[];
  teams: DemoTeam[];
  members: { teamId: string; userId: string }[];
  projects: DemoProject[];
  tasks: DemoTask[];
};

export type DemoResult<T> = { ok: true; state: DemoState; value: T } | { ok: false; error: string };

const PRIORITIES: readonly Priority[] = ["urgent", "high", "normal"];
const LIMIT_HINT = "Sign in with your email to use the full app.";

class DemoError extends Error {}

/** Runs `fn`; a DemoError becomes { ok: false }, anything else is a real bug and is rethrown. */
function attempt<T>(fn: () => { state: DemoState; value: T }): DemoResult<T> {
  try {
    return { ok: true, ...fn() };
  } catch (e) {
    if (e instanceof DemoError) return { ok: false, error: e.message };
    throw e;
  }
}

const fail = (message: string): never => {
  throw new DemoError(message);
};

function rule(r: RuleResult): TaskState {
  return r.ok ? r.state : fail(r.error);
}

function newId(): string {
  return globalThis.crypto.randomUUID();
}

function checkName(raw: unknown, label: string, max = 200): string {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v === "") fail(`${label} is required`);
  if (Array.from(v).length > max) fail(`${label} must be ${max} characters or fewer`);
  return v;
}

function checkDueDate(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) return value;
  }
  return fail("Due date must be a valid date (YYYY-MM-DD)");
}

function checkPriority(p: unknown): Priority {
  return PRIORITIES.includes(p as Priority) ? (p as Priority) : fail("Invalid priority");
}

const isMember = (s: DemoState, teamId: string, userId: string) =>
  s.members.some((m) => m.teamId === teamId && m.userId === userId);

function teamOrFail(s: DemoState, teamId: string): DemoTeam {
  const team = s.teams.find((t) => t.id === teamId);
  if (!team || !isMember(s, teamId, s.meId)) fail("Team not found");
  return team!;
}

function projectOrFail(s: DemoState, projectId: string): DemoProject {
  const p = s.projects.find((x) => x.id === projectId);
  if (!p || !isMember(s, p.teamId, s.meId)) fail("Project not found");
  return p!;
}

function taskOrFail(s: DemoState, taskId: string): { task: DemoTask; project: DemoProject } {
  const task = s.tasks.find((t) => t.id === taskId);
  if (!task) return fail("Task not found");
  const project = s.projects.find((p) => p.id === task.projectId);
  if (!project || !isMember(s, project.teamId, s.meId)) fail("Task not found");
  return { task, project: project! };
}

function assertOwnerIsMember(s: DemoState, teamId: string, ownerId: string) {
  if (!isMember(s, teamId, ownerId)) fail("Owner must be a member of the team");
}

const replace = <T extends { id: string }>(list: T[], next: T): T[] => list.map((x) => (x.id === next.id ? next : x));

/* ---------- reads ---------- */

export function visibleTeams(s: DemoState): DemoTeam[] {
  return s.teams.filter((t) => isMember(s, t.id, s.meId)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** Projects in the visitor's teams, in display order; `archived` picks the Archived view. */
export function visibleProjects(s: DemoState, opts: { archived: boolean }): DemoProject[] {
  const teams = new Set(visibleTeams(s).map((t) => t.id));
  return sortProjects(s.projects.filter((p) => teams.has(p.teamId) && (p.state === "archived") === opts.archived));
}

export function getProject(s: DemoState, projectId: string): DemoProject | null {
  const p = s.projects.find((x) => x.id === projectId);
  return p && isMember(s, p.teamId, s.meId) ? p : null;
}

export function teamMembers(s: DemoState, teamId: string): DemoPerson[] {
  const ids = new Set(s.members.filter((m) => m.teamId === teamId).map((m) => m.userId));
  return s.people.filter((p) => ids.has(p.id)).sort((a, b) => (a.email < b.email ? -1 : 1));
}

export function projectCounts(s: DemoState, projectId: string): Record<TaskStatus, number> {
  return countsByStatus(s.tasks.filter((t) => t.projectId === projectId && t.deletedAt === null));
}

export function listTasks(s: DemoState, projectId: string, status: TaskStatus): DemoTask[] {
  return sortTasks(s.tasks.filter((t) => t.projectId === projectId && t.status === status && t.deletedAt === null));
}

/* ---------- teams ---------- */

export function createTeam(s: DemoState, input: { name: string; color: string }): DemoResult<DemoTeam> {
  return attempt(() => {
    const name = checkName(input.name, "Team name");
    if (typeof input.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(input.color)) {
      fail("Color must be a hex value like #7c4dde");
    }
    if (s.teams.length >= DEMO_LIMITS.teams) fail(`The demo allows up to ${DEMO_LIMITS.teams} teams. ${LIMIT_HINT}`);
    const team: DemoTeam = { id: newId(), name, color: input.color };
    return {
      state: { ...s, teams: [...s.teams, team], members: [...s.members, { teamId: team.id, userId: s.meId }] },
      value: team,
    };
  });
}

export function addMember(s: DemoState, teamId: string): DemoResult<DemoPerson> {
  return attempt(() => {
    teamOrFail(s, teamId);
    return fail(`Inviting people is turned off in the demo. ${LIMIT_HINT}`);
  });
}

export function removeMember(s: DemoState, teamId: string, userId: string): DemoResult<null> {
  return attempt(() => {
    teamOrFail(s, teamId);
    if (!isMember(s, teamId, userId)) return { state: s, value: null };
    const teamProjects = new Set(s.projects.filter((p) => p.teamId === teamId).map((p) => p.id));
    const busy = s.tasks.filter(
      (t) =>
        teamProjects.has(t.projectId) &&
        t.ownerId === userId &&
        (t.status === "doing" || t.status === "pending") &&
        t.deletedAt === null,
    ).length;
    if (busy > 0) fail(`Reassign ${busy} ${busy === 1 ? "task" : "tasks"} first`);
    const tasks = s.tasks.map((t) =>
      teamProjects.has(t.projectId) && t.ownerId === userId && t.status === "assigned"
        ? { ...t, status: "unassigned" as const, ownerId: null }
        : t,
    );
    const members = s.members.filter((m) => !(m.teamId === teamId && m.userId === userId));
    return { state: { ...s, tasks, members }, value: null };
  });
}

export function deleteTeam(s: DemoState, teamId: string): DemoResult<null> {
  return attempt(() => {
    teamOrFail(s, teamId);
    const n = s.projects.filter((p) => p.teamId === teamId).length;
    if (n > 0) {
      fail(`This team still has ${n} ${n === 1 ? "project" : "projects"} (archived ones count). Teams with projects can't be deleted.`);
    }
    return {
      state: { ...s, teams: s.teams.filter((t) => t.id !== teamId), members: s.members.filter((m) => m.teamId !== teamId) },
      value: null,
    };
  });
}

/* ---------- projects ---------- */

export function createProject(
  s: DemoState,
  input: { teamId: string; name: string; priority: Priority; dueDate: string | null },
): DemoResult<DemoProject> {
  return attempt(() => {
    teamOrFail(s, input.teamId);
    const name = checkName(input.name, "Project name");
    const priority = checkPriority(input.priority);
    const dueDate = checkDueDate(input.dueDate);
    if (s.projects.length >= DEMO_LIMITS.projects) {
      fail(`The demo allows up to ${DEMO_LIMITS.projects} projects. ${LIMIT_HINT}`);
    }
    const project: DemoProject = { id: newId(), teamId: input.teamId, name, priority, dueDate, state: "active" };
    return { state: { ...s, projects: [...s.projects, project] }, value: project };
  });
}

export function updateProject(
  s: DemoState,
  projectId: string,
  patch: { name?: string; priority?: Priority; dueDate?: string | null },
): DemoResult<DemoProject> {
  return attempt(() => {
    const cur = projectOrFail(s, projectId);
    const next: DemoProject = { ...cur };
    if (patch.name !== undefined) next.name = checkName(patch.name, "Project name");
    if (patch.priority !== undefined) next.priority = checkPriority(patch.priority);
    if (patch.dueDate !== undefined) next.dueDate = checkDueDate(patch.dueDate);
    return { state: { ...s, projects: replace(s.projects, next) }, value: next };
  });
}

export function setProjectArchived(s: DemoState, projectId: string, archived: boolean): DemoResult<DemoProject> {
  return attempt(() => {
    const cur = projectOrFail(s, projectId);
    const next: DemoProject = { ...cur, state: archived ? "archived" : "active" };
    return { state: { ...s, projects: replace(s.projects, next) }, value: next };
  });
}

/* ---------- tasks ---------- */

function title(raw: unknown): string {
  const r = validateTitle(typeof raw === "string" ? raw : "");
  return r.ok ? r.title : fail(r.error);
}

export function createTask(
  s: DemoState,
  projectId: string,
  input: { title: string; ownerId: string | null; dueDate: string | null },
  now: Date = new Date(),
): DemoResult<DemoTask> {
  return attempt(() => {
    const project = projectOrFail(s, projectId);
    const t = title(input.title);
    const dueDate = checkDueDate(input.dueDate);
    const ownerId = input.ownerId || null;
    if (ownerId !== null) assertOwnerIsMember(s, project.teamId, ownerId);
    // Tasks in the trash count too, so deleting cannot be used to get around the cap.
    if (s.tasks.length >= DEMO_LIMITS.tasks) fail(`The demo allows up to ${DEMO_LIMITS.tasks} tasks. ${LIMIT_HINT}`);
    const state = newTaskState(ownerId);
    const task: DemoTask = {
      id: newId(),
      projectId,
      title: t,
      dueDate,
      status: state.status,
      ownerId: state.ownerId,
      stuckReason: state.stuckReason,
      createdAt: now.toISOString(),
      deletedAt: null,
    };
    return { state: { ...s, tasks: [...s.tasks, task] }, value: task };
  });
}

export function updateTask(
  s: DemoState,
  taskId: string,
  patch: { title?: string; ownerId?: string | null; status?: TaskStatus; dueDate?: string | null; stuckReason?: string },
): DemoResult<DemoTask> {
  return attempt(() => {
    const { task: cur, project } = taskOrFail(s, taskId);
    if (cur.deletedAt !== null) fail("Task not found");
    const newTitle = patch.title !== undefined ? title(patch.title) : undefined;
    const newDue = patch.dueDate !== undefined ? checkDueDate(patch.dueDate) : undefined;
    if (patch.status !== undefined && !STATUS_ORDER.includes(patch.status)) fail("Invalid status");

    let state: TaskState = { status: cur.status, ownerId: cur.ownerId, stuckReason: cur.stuckReason };
    if (patch.ownerId !== undefined) {
      const ownerId = patch.ownerId || null;
      if (ownerId !== null && ownerId !== cur.ownerId) assertOwnerIsMember(s, project.teamId, ownerId);
      state = rule(setOwner(state, ownerId));
    }
    if (patch.status !== undefined && patch.status !== state.status) {
      state = rule(setStatus(state, patch.status, { stuckReason: patch.stuckReason }));
    } else if (state.status === "pending" && patch.stuckReason !== undefined) {
      const reason = patch.stuckReason.trim();
      if (reason === "") fail("A pending task needs a reason it is stuck");
      state = { ...state, stuckReason: reason };
    }
    // Reopening a Succeeded task needs its owner to still be on the team.
    if (
      cur.status === "succeeded" &&
      state.ownerId !== null &&
      state.ownerId === cur.ownerId &&
      (state.status === "assigned" || state.status === "doing" || state.status === "pending")
    ) {
      assertOwnerIsMember(s, project.teamId, state.ownerId);
    }

    const next: DemoTask = {
      ...cur,
      ...state,
      ...(newTitle !== undefined && { title: newTitle }),
      ...(newDue !== undefined && { dueDate: newDue }),
    };
    return { state: { ...s, tasks: replace(s.tasks, next) }, value: next };
  });
}

export function deleteTask(s: DemoState, taskId: string, now: Date = new Date()): DemoResult<null> {
  return attempt(() => {
    const { task } = taskOrFail(s, taskId);
    if (task.deletedAt !== null) fail("Task not found");
    return { state: { ...s, tasks: replace(s.tasks, { ...task, deletedAt: now.toISOString() }) }, value: null };
  });
}

export function restoreTask(s: DemoState, taskId: string): DemoResult<DemoTask> {
  return attempt(() => {
    const { task, project } = taskOrFail(s, taskId);
    if (task.deletedAt === null) fail("Task not found");
    let next: DemoTask = { ...task, deletedAt: null };
    // A doing/pending task whose owner left the team meanwhile goes back to unassigned.
    if (next.ownerId !== null && (next.status === "doing" || next.status === "pending") && !isMember(s, project.teamId, next.ownerId)) {
      next = { ...next, status: "unassigned", ownerId: null, stuckReason: null };
    }
    return { state: { ...s, tasks: replace(s.tasks, next) }, value: next };
  });
}

/** True when `v` looks like a DemoState this version can use (guards against stale or edited storage). */
export function isDemoState(v: unknown): v is DemoState {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Partial<DemoState>;
  return (
    s.version === 1 &&
    typeof s.meId === "string" &&
    [s.people, s.teams, s.members, s.projects, s.tasks].every(Array.isArray)
  );
}
