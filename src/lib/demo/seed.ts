import type { DemoState, DemoTask } from "./store";

/** YYYY-MM-DD `days` after `date`, by calendar day (no time zones involved). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * The sample workspace a visitor starts with: one team, three people and two projects whose tasks
 * cover every status. Dates are relative to `today`, so the demo never looks stale.
 */
export function seedDemo(today: string): DemoState {
  const me = "demo-you";
  const alex = "demo-alex";
  const priya = "demo-priya";
  const team = "demo-team";
  const ai = "demo-project-ai";
  const web = "demo-project-web";
  const created = `${today}T09:00:00.000Z`;

  let n = 0;
  const task = (
    projectId: string,
    title: string,
    status: DemoTask["status"],
    ownerId: string | null,
    dueIn: number | null,
    stuckReason: string | null = null,
  ): DemoTask => ({
    id: `demo-task-${++n}`,
    projectId,
    title,
    status,
    ownerId,
    dueDate: dueIn === null ? null : addDays(today, dueIn),
    stuckReason,
    createdAt: created,
    deletedAt: null,
  });

  return {
    version: 1,
    meId: me,
    people: [
      { id: me, email: "you@demo.local", name: "You" },
      { id: alex, email: "alex.chen@demo.local", name: "Alex Chen" },
      { id: priya, email: "priya.patel@demo.local", name: "Priya Patel" },
    ],
    teams: [{ id: team, name: "Demo Team", color: "#7c4dde" }],
    members: [me, alex, priya].map((userId) => ({ teamId: team, userId })),
    projects: [
      { id: ai, teamId: team, name: "AI Assistant Rollout", priority: "urgent", dueDate: addDays(today, 14), state: "active" },
      { id: web, teamId: team, name: "Website Refresh", priority: "normal", dueDate: addDays(today, 30), state: "active" },
    ],
    tasks: [
      task(ai, "Pick an approved AI tool for the team", "succeeded", me, null),
      task(ai, "Connect the assistant to SharePoint", "doing", alex, 5),
      task(ai, "Get IT sign-off on data access", "pending", alex, 2, "Waiting on IT approval"),
      task(ai, "Write a how-to guide for staff", "assigned", priya, 9),
      task(ai, "Measure time saved after two weeks", "unassigned", null, 20),
      task(ai, "Train the help desk on the new tool", "unassigned", null, null),
      task(web, "Audit the current pages", "succeeded", me, null),
      task(web, "Redesign the homepage", "doing", me, 7),
      task(web, "Update the contact form", "doing", priya, 12),
      task(web, "Fix broken links", "succeeded", alex, null),
    ],
  };
}
