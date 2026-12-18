import { Suspense } from "react";
import { DemoProject } from "./DemoProject";

const loading = <p className="p-8 text-sm text-zinc-500">Loading demo...</p>;

export default function DemoProjectPage() {
  return (
    <Suspense fallback={loading}>
      <DemoProject />
    </Suspense>
  );
}
