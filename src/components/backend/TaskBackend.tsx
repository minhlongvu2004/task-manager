"use client";
import { createContext, useContext } from "react";
import {
  createTaskAction,
  deleteTaskAction,
  restoreTaskAction,
  updateTaskAction,
  type ActionResult,
} from "@/app/projects/[id]/actions";

/**
 * Where task changes go. The real app uses its server actions (the default); the browser demo
 * provides its own implementation that edits data kept in the visitor's browser.
 */
export type TaskBackend = {
  createTask: (projectId: string, input: { title: string; ownerId: string | null; dueDate: string | null }) => Promise<ActionResult>;
  updateTask: (taskId: string, patch: Record<string, unknown>) => Promise<ActionResult>;
  deleteTask: (taskId: string) => Promise<ActionResult>;
  restoreTask: (taskId: string) => Promise<ActionResult>;
};

const serverTasks: TaskBackend = {
  createTask: (projectId, input) => createTaskAction(projectId, input),
  updateTask: (taskId, patch) => updateTaskAction(taskId, patch),
  deleteTask: (taskId) => deleteTaskAction(taskId),
  restoreTask: (taskId) => restoreTaskAction(taskId),
};

const TaskBackendContext = createContext<TaskBackend>(serverTasks);

export function TaskBackendProvider({ value, children }: { value: TaskBackend; children: React.ReactNode }) {
  return <TaskBackendContext.Provider value={value}>{children}</TaskBackendContext.Provider>;
}

export function useTaskBackend(): TaskBackend {
  return useContext(TaskBackendContext);
}
