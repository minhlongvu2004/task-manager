import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  search: new URLSearchParams(),
  id: "demo-project-ai",
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, refresh: nav.refresh }),
  useSearchParams: () => nav.search,
  useParams: () => ({ id: nav.id }),
}));
// The demo must never reach the server: any server action call fails the test.
const serverCalled = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/teams", () =>
  Object.fromEntries(
    ["createTeamAction", "addMemberAction", "removeMemberAction", "deleteTeamAction", "createProjectAction", "updateProjectAction", "setProjectArchivedAction"].map(
      (k) => [k, serverCalled],
    ),
  ),
);
vi.mock("@/app/projects/[id]/actions", () =>
  Object.fromEntries(["createTaskAction", "updateTaskAction", "deleteTaskAction", "restoreTaskAction"].map((k) => [k, serverCalled])),
);

import { DemoBackends } from "@/app/demo/DemoBackends";
import { DemoProjects } from "@/app/demo/DemoProjects";
import { DemoProject } from "@/app/demo/projects/[id]/DemoProject";
import { resetDemo } from "@/lib/demo/browser";

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  resetDemo();
  nav.search = new URLSearchParams();
  nav.id = "demo-project-ai";
});

describe("demo projects screen", () => {
  it("shows the sample team and both sample projects, linked under /demo", () => {
    render(
      <DemoBackends>
        <DemoProjects />
      </DemoBackends>,
    );
    expect(screen.getByRole("heading", { name: "Demo Team" })).toBeInTheDocument();
    const ai = screen.getByRole("link", { name: /AI Assistant Rollout/ });
    expect(ai).toHaveAttribute("href", "/demo/projects/demo-project-ai");
    expect(screen.getByRole("link", { name: /Website Refresh/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset demo" })).toBeInTheDocument();
  });

  it("explains that inviting is off instead of calling the server", async () => {
    render(
      <DemoBackends>
        <DemoProjects />
      </DemoBackends>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Members" }));
    await userEvent.type(screen.getByLabelText("Email"), "someone@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/turned off in the demo/);
    expect(serverCalled).not.toHaveBeenCalled();
  });
});

describe("demo project screen", () => {
  it("lists the Doing tasks by default and shows counts for every tab", () => {
    render(
      <DemoBackends>
        <DemoProject />
      </DemoBackends>,
    );
    expect(screen.getByRole("heading", { name: "AI Assistant Rollout" })).toBeInTheDocument();
    expect(screen.getByText("Connect the assistant to SharePoint")).toBeInTheDocument();
    expect(document.querySelector('[data-count="pending"]')).toHaveTextContent("1");
    expect(screen.queryByRole("link", { name: "Trash" })).not.toBeInTheDocument();
  });

  it("creates a task in the browser, and it survives a re-render from storage", async () => {
    const { unmount } = render(
      <DemoBackends>
        <DemoProject />
      </DemoBackends>,
    );
    const before = Number(document.querySelector('[data-count="unassigned"]')!.textContent);
    await userEvent.click(screen.getByRole("button", { name: "+ New task" }));
    const panel = screen.getByRole("form", { name: "New task" });
    await userEvent.type(within(panel).getByLabelText("Title"), "Book the training room");
    await userEvent.click(within(panel).getByRole("button", { name: "Create task" }));
    expect(document.querySelector('[data-count="unassigned"]')).toHaveTextContent(String(before + 1));
    expect(serverCalled).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("task-manager-demo-v1")).toContain("Book the training room");

    unmount();
    nav.search = new URLSearchParams("tab=unassigned");
    render(
      <DemoBackends>
        <DemoProject />
      </DemoBackends>,
    );
    expect(screen.getByText("Book the training room")).toBeInTheDocument();
  });

  it("shows a friendly message for a project that is not in the demo", () => {
    nav.id = "not-a-demo-project";
    render(
      <DemoBackends>
        <DemoProject />
      </DemoBackends>,
    );
    expect(screen.getByText(/isn.t in your demo/)).toBeInTheDocument();
  });
});
