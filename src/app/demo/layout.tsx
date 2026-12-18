import type { Metadata } from "next";
import Link from "next/link";
import { DemoBackends } from "./DemoBackends";

export const metadata: Metadata = {
  title: "Task Manager demo",
  description: "Try Task Manager in your browser, no sign-up needed",
};

/** Everything under /demo runs in the visitor's browser: no account, nothing saved on the server. */
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <DemoBackends>
      <div
        role="status"
        className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900"
      >
        You&apos;re trying a demo. Changes stay in this browser tab and disappear when you close it.{" "}
        <Link href="/signin" className="font-semibold underline underline-offset-2">
          Sign in
        </Link>{" "}
        to use the real app.
      </div>
      {children}
    </DemoBackends>
  );
}
