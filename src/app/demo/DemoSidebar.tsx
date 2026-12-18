"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { resetDemo } from "@/lib/demo/browser";

const item = "block w-full rounded-md px-2.5 py-1.5 text-left text-sm";

/** The demo's sidebar: the same look as the app's, with Reset and Sign in instead of Sign out. */
export function DemoSidebar() {
  const router = useRouter();
  return (
    <aside className="flex flex-col border-b border-zinc-200 bg-white p-3 sm:w-[200px] sm:shrink-0 sm:border-b-0 sm:border-r sm:px-2.5 sm:py-4">
      <div className="mb-3 px-2 text-sm font-bold">
        Task Manager
        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 align-[1px] text-[10px] font-bold text-amber-800">DEMO</span>
      </div>
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        <Link href="/demo" aria-current="page" className={`${item} bg-indigo-50 font-semibold text-indigo-700`}>
          Projects
        </Link>
      </nav>
      <div className="mt-2 flex flex-col gap-0.5 sm:mt-auto sm:pt-4">
        <button
          type="button"
          onClick={() => {
            resetDemo();
            router.push("/demo");
          }}
          className={`${item} text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900`}
        >
          Reset demo
        </button>
        <Link href="/signin" className={`${item} text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900`}>
          Sign in
        </Link>
      </div>
    </aside>
  );
}
