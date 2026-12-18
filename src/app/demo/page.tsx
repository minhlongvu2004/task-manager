import { Suspense } from "react";
import { DemoProjects } from "./DemoProjects";

const loading = <p className="p-8 text-sm text-zinc-500">Loading demo...</p>;

export default function DemoProjectsPage() {
  return (
    <Suspense fallback={loading}>
      <DemoProjects />
    </Suspense>
  );
}
