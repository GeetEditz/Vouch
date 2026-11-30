import "server-only";

import { notFound } from "next/navigation";

import { serverEnv } from "@/lib/env.server";
import { requireUser } from "@/lib/session";

/** Admin pages and actions. Anyone else gets "not found", not a hint that they exist. */
export async function requireAdmin() {
  const user = await requireUser();
  if (!serverEnv.adminEmails.includes(user.email.toLowerCase())) notFound();
  return user;
}
