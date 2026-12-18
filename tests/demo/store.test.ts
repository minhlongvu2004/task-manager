import { describe, expect, it } from "vitest";
import {
  DEMO_LIMITS,
  addMember,
  createProject,
  createTask,
  createTeam,
  deleteTask,
  deleteTeam,
  listTasks,
  projectCounts,
  removeMember,
  restoreTask,
  setProjectArchived,
  teamMembers,
  updateProject,
  updateTask,
  visibleProjects,
  visibleTeams,
  type DemoResult,
  type DemoState,
} from "@/lib/demo/store";
import { seedDemo } from "@/lib/demo/seed";

const TODAY = "2027-01-10";
const NOW = new Date("2027-01-10T15:00:00Z");

function ok<T>(r: DemoResult<T>): { state: DemoState; value: T } {
  if (!r.ok) throw new Error(`expected ok, got: ${r.error}`);
  return r;
}
function err<T>(r: DemoResult<T>): string {
  if (r.ok) throw new Error("expected an error");
  return r.error;
}

describe("seedDemo", () => {
  const s = seedDemo(TODAY);

  it("has one team the visitor belongs to, with two sample projects", () => {
    expect(visibleTeams(s).map((t) => t.name)).toEqual(["Demo Team"]);
    expect(visibleProjects(s, { archived: false }).map((p) => p.name)).toEqual(["AI Assistant Rollout", "Website Refresh"]);
  });

  it("gives the first project at least one task in every status", () => {
    const ai = visibleProjects(s, { archived: false })[0];
    const counts = projectCounts(s, ai.id);
    for (const n of Object.values(counts)) expect(n).toBeGreaterThan(0);
  });

  it("gives every pending task a stuck reason and every non-unassigned task an owner", () => {
    for (const t of s.tasks) {
      if (t.status === "pending") expect(t.stuckReason).toBeTruthy();
      if (t.status !== "unassigned") expect(t.ownerId).not.toBeNull();
      else expect(t.ownerId).toBeNull();
    }
  });

  it("dates everything relative to today, so nothing is overdue on day one", () => {
    for (const d of [...s.projects.map((p) => p.dueDate), ...s.tasks.map((t) => t.dueDate)]) {
      if (d !== null) expect(d >= TODAY).toBe(true);
    }
  });

  it("stays within the demo limits", () => {
    expect(s.projects.length).toBeLessThanOrEqual(DEMO_LIMITS.projects);
    expect(s.tasks.length).toBeLessThanOrEqual(DEMO_LIMITS.tasks);
  });
});

describe("tasks follow the same rules as the real app", () => {
  const s0 = seedDemo(TODAY);
  const project = s0.projects[0];
  const members = teamMembers(s0, project.teamId);

  it("a new task without an owner starts Unassigned, with an owner starts Assigned", () => {
    const a = ok(createTask(s0, project.id, { title: "  Plan  ", ownerId: null, dueDate: null }, NOW));
    expect(a.value).toMatchObject({ title: "Plan", status: "unassigned", ownerId: null });
    const b = ok(createTask(s0, project.id, { title: "Do", ownerId: members[1].id, dueDate: "2027-02-01" }, NOW));
    expect(b.value).toMatchObject({ status: "assigned", ownerId: members[1].id });
  });

  it("rejects an empty title, a bad date and an owner outside the team", () => {
    expect(err(createTask(s0, project.id, { title: "  ", ownerId: null, dueDate: null }, NOW))).toMatch(/Title/);
    expect(err(createTask(s0, project.id, { title: "x", ownerId: null, dueDate: "2027-02-30" }, NOW))).toMatch(/date/);
    expect(err(createTask(s0, project.id, { title: "x", ownerId: "stranger", dueDate: null }, NOW))).toMatch(/member/);
  });

  it("moving to Pending needs a reason; moving to Unassigned clears the owner", () => {
    const { state, value } = ok(createTask(s0, project.id, { title: "t", ownerId: members[0].id, dueDate: null }, NOW));
    expect(err(updateTask(state, value.id, { status: "pending" }))).toMatch(/reason/);
    const p = ok(updateTask(state, value.id, { status: "pending", stuckReason: " blocked " }));
    expect(p.value).toMatchObject({ status: "pending", stuckReason: "blocked" });
    const u = ok(updateTask(p.state, value.id, { status: "unassigned" }));
    expect(u.value).toMatchObject({ status: "unassigned", ownerId: null, stuckReason: null });
  });

  it("a Doing task keeps its owner", () => {
    const { state, value } = ok(createTask(s0, project.id, { title: "t", ownerId: members[0].id, dueDate: null }, NOW));
    const d = ok(updateTask(state, value.id, { status: "doing" }));
    expect(err(updateTask(d.state, value.id, { ownerId: null }))).toMatch(/keep its owner/);
  });

  it("delete hides a task from lists and counts; restore brings it back", () => {
    const { state, value } = ok(createTask(s0, project.id, { title: "gone", ownerId: null, dueDate: null }, NOW));
    const before = projectCounts(state, project.id).unassigned;
    const d = ok(deleteTask(state, value.id, NOW));
    expect(projectCounts(d.state, project.id).unassigned).toBe(before - 1);
    expect(listTasks(d.state, project.id, "unassigned").some((t) => t.id === value.id)).toBe(false);
    expect(err(deleteTask(d.state, value.id, NOW))).toMatch(/not found/i);
    const r = ok(restoreTask(d.state, value.id));
    expect(listTasks(r.state, project.id, "unassigned").some((t) => t.id === value.id)).toBe(true);
  });

  it("lists tasks by due date, undated last", () => {
    let s = s0;
    s = ok(createTask(s, project.id, { title: "late", ownerId: null, dueDate: "2027-03-01" }, NOW)).state;
    s = ok(createTask(s, project.id, { title: "none", ownerId: null, dueDate: null }, NOW)).state;
    s = ok(createTask(s, project.id, { title: "soon", ownerId: null, dueDate: "2027-01-12" }, NOW)).state;
    const titles = listTasks(s, project.id, "unassigned").map((t) => t.title);
    expect(titles.indexOf("soon")).toBeLessThan(titles.indexOf("late"));
    expect(titles.indexOf("late")).toBeLessThan(titles.indexOf("none"));
  });

  it("never changes the state it was given", () => {
    const frozen = JSON.stringify(s0);
    createTask(s0, project.id, { title: "x", ownerId: null, dueDate: null }, NOW);
    updateTask(s0, s0.tasks[0].id, { title: "renamed" });
    expect(JSON.stringify(s0)).toBe(frozen);
  });
});

describe("projects and teams", () => {
  const s0 = seedDemo(TODAY);

  it("creates, edits and archives projects", () => {
    const team = visibleTeams(s0)[0];
    const c = ok(createProject(s0, { teamId: team.id, name: "New", priority: "high", dueDate: null }));
    const e = ok(updateProject(c.state, c.value.id, { name: "Renamed", priority: "urgent" }));
    expect(e.value).toMatchObject({ name: "Renamed", priority: "urgent" });
    const a = ok(setProjectArchived(e.state, c.value.id, true));
    expect(visibleProjects(a.state, { archived: true }).map((p) => p.name)).toContain("Renamed");
    expect(visibleProjects(a.state, { archived: false }).map((p) => p.name)).not.toContain("Renamed");
  });

  it("rejects a bad priority and an unknown team", () => {
    const team = visibleTeams(s0)[0];
    expect(err(createProject(s0, { teamId: team.id, name: "x", priority: "meh" as never, dueDate: null }))).toMatch(/priority/i);
    expect(err(createProject(s0, { teamId: "nope", name: "x", priority: "normal", dueDate: null }))).toMatch(/not found/i);
  });

  it("creates a team with the visitor as its only member", () => {
    const t = ok(createTeam(s0, { name: "Side", color: "#2563eb" }));
    expect(teamMembers(t.state, t.value.id).map((m) => m.id)).toEqual([s0.meId]);
    expect(err(createTeam(s0, { name: "Bad", color: "red" }))).toMatch(/Color/);
  });

  it("only deletes a team with no projects", () => {
    const team = visibleTeams(s0)[0];
    expect(err(deleteTeam(s0, team.id))).toMatch(/projects/);
    const t = ok(createTeam(s0, { name: "Empty", color: "#2563eb" }));
    const d = ok(deleteTeam(t.state, t.value.id));
    expect(visibleTeams(d.state).some((x) => x.id === t.value.id)).toBe(false);
  });

  it("removing a member blocks while they have Doing or Pending tasks", () => {
    const team = visibleTeams(s0)[0];
    const busy = s0.tasks.find((t) => t.status === "doing" && t.ownerId !== s0.meId)!;
    expect(err(removeMember(s0, team.id, busy.ownerId!))).toMatch(/Reassign/);
  });
});

describe("demo limits", () => {
  const s0 = seedDemo(TODAY);
  const team = visibleTeams(s0)[0];

  it("turns off inviting people", () => {
    expect(err(addMember(s0, team.id))).toMatch(/demo/i);
  });

  it(`caps projects at ${DEMO_LIMITS.projects}`, () => {
    let s = s0;
    while (s.projects.length < DEMO_LIMITS.projects) {
      s = ok(createProject(s, { teamId: team.id, name: `P${s.projects.length}`, priority: "normal", dueDate: null })).state;
    }
    expect(err(createProject(s, { teamId: team.id, name: "one too many", priority: "normal", dueDate: null }))).toMatch(/demo/i);
  });

  it(`caps tasks at ${DEMO_LIMITS.tasks}, counting ones in the trash`, () => {
    let s = s0;
    const pid = s0.projects[0].id;
    while (s.tasks.length < DEMO_LIMITS.tasks) {
      s = ok(createTask(s, pid, { title: `T${s.tasks.length}`, ownerId: null, dueDate: null }, NOW)).state;
    }
    expect(err(createTask(s, pid, { title: "over", ownerId: null, dueDate: null }, NOW))).toMatch(/demo/i);
    s = ok(deleteTask(s, s.tasks[0].id, NOW)).state;
    expect(err(createTask(s, pid, { title: "over", ownerId: null, dueDate: null }, NOW))).toMatch(/demo/i);
  });

  it(`caps teams at ${DEMO_LIMITS.teams}`, () => {
    let s = s0;
    while (s.teams.length < DEMO_LIMITS.teams) s = ok(createTeam(s, { name: `T${s.teams.length}`, color: "#2563eb" })).state;
    expect(err(createTeam(s, { name: "over", color: "#2563eb" }))).toMatch(/demo/i);
  });
});
