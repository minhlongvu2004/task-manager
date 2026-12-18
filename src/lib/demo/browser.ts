/*
 * Keeps the demo's DemoState in the visitor's browser tab (sessionStorage): it survives page loads
 * and navigation, and is gone when the tab closes. Nothing is ever sent to the server.
 * Shaped for React's useSyncExternalStore: subscribe / getSnapshot / getServerSnapshot.
 */
import { localToday } from "@/lib/today";
import { seedDemo } from "./seed";
import { isDemoState, type DemoResult, type DemoState } from "./store";

const KEY = "task-manager-demo-v1";

let current: DemoState | null = null;
const listeners = new Set<() => void>();

/** Today in the visitor's own time zone, so sample due dates look right wherever they are. */
export function browserToday(): string {
  return localToday(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

function load(): DemoState {
  if (current) return current;
  try {
    const raw = sessionStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    current = isDemoState(parsed) ? parsed : seedDemo(browserToday());
  } catch {
    current = seedDemo(browserToday()); // storage blocked or corrupt: start fresh in memory
  }
  return current;
}

function commit(next: DemoState): void {
  current = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the demo still works for this page view.
  }
  for (const l of listeners) l();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSnapshot = (): DemoState => load();

/** The server has no demo data: pages render a loading state until the browser takes over. */
export const getServerSnapshot = (): DemoState | null => null;

/** Applies a store change; on success the new state is saved and every subscriber re-renders. */
export function apply<T>(change: (s: DemoState) => DemoResult<T>): DemoResult<T> {
  const result = change(load());
  if (result.ok) commit(result.state);
  return result;
}

/** Starts the demo over with fresh sample data. */
export function resetDemo(): void {
  commit(seedDemo(browserToday()));
}
