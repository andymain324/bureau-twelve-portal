"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Andy's private task list. Every action re-checks that the caller is Andy;
// the database (admin-only row rules on admin_tasks) enforces it again.

export type Result = { error: string | null };

async function db() {
  await requireAdmin();
  return createClient();
}

function taskFields(f: FormData) {
  const str = (k: string, max: number) => {
    const v = String(f.get(k) ?? "").trim().slice(0, max);
    return v.length ? v : null;
  };
  const due = String(f.get("due_on") ?? "");
  const client = String(f.get("client_id") ?? "");
  const p = Number(f.get("priority"));
  return {
    bucket: String(f.get("bucket")) === "client" ? "client" : "general",
    priority: [1, 2, 3].includes(p) ? p : 2,
    title: str("title", 300),
    notes: str("notes", 4000),
    due_on: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    client_id: /^[0-9a-f-]{36}$/i.test(client) ? client : null,
  };
}

function refresh(clientId?: string | null) {
  revalidatePath("/admin/tasks");
  revalidatePath("/admin");
  if (clientId) revalidatePath(`/admin/clients/${clientId}`);
}

export async function addTask(f: FormData): Promise<void> {
  const supabase = await db();
  const fields = taskFields(f);
  if (!fields.title) return;
  await supabase.from("admin_tasks").insert(fields);
  refresh(fields.client_id);
}

export async function updateTask(id: string, f: FormData): Promise<void> {
  const supabase = await db();
  const fields = taskFields(f);
  if (!fields.title) return;
  const { data: before } = await supabase.from("admin_tasks").select("client_id").eq("id", id).single();
  await supabase.from("admin_tasks").update(fields).eq("id", id);
  refresh(fields.client_id);
  if (before?.client_id && before.client_id !== fields.client_id) refresh(before.client_id);
}

export async function setTaskDone(id: string, clientId: string | null, done: boolean): Promise<void> {
  const supabase = await db();
  await supabase.from("admin_tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  refresh(clientId);
}

export async function setTaskPriority(id: string, clientId: string | null, priority: number): Promise<void> {
  if (![1, 2, 3].includes(priority)) return;
  const supabase = await db();
  await supabase.from("admin_tasks").update({ priority }).eq("id", id);
  refresh(clientId);
}

export async function deleteTask(id: string, clientId: string | null): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("admin_tasks").delete().eq("id", id);
  refresh(clientId);
  return { error: error ? error.message : null };
}
