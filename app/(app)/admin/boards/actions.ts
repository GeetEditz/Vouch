"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin";
import { recognise } from "@/lib/ats/recognize";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { TOO_MANY, withinLimit } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createHttp } from "@/supabase/functions/_shared/ingest/http";
import { SOURCES } from "@/supabase/functions/_shared/sources";

type Result = { ok: true; message: string } | Extract<ActionResult, { ok: false }>;

async function guard() {
  const user = await requireAdmin();
  return (await withinLimit("write", user.id)) ? null : TOO_MANY;
}

export async function addBoard(link: string, company: string): Promise<Result> {
  const input = z.object({ link: z.string().trim().min(1).max(300), company: z.string().trim().max(120) }).safeParse({ link, company });
  if (!input.success) return { ok: false, error: "Paste a careers page link." };
  const limited = await guard();
  if (limited) return limited;

  const board = recognise(input.data.link);
  if (!board) return { ok: false, error: "That isn’t a board we can read." };
  const { error } = await createAdminClient()
    .from("boards")
    .insert({ ...board, company_name: input.data.company, status: "pending", added_by: "admin" });
  if (error) return { ok: false, error: error.code === "23505" ? "That board is already listed." : "Couldn’t add it." };
  revalidatePath("/admin/boards");
  return { ok: true, message: `Added ${board.provider} ${board.board}` };
}

const id = z.uuid();

/** Reads the board once, without storing anything, to see whether it answers. */
export async function probeBoard(boardId: string): Promise<Result> {
  if (!id.safeParse(boardId).success) return { ok: false, error: "Unknown board." };
  const limited = await guard();
  if (limited) return limited;

  const { data: board } = await createAdminClient()
    .from("boards")
    .select("provider, board, region, company_name")
    .eq("id", boardId)
    .maybeSingle();
  const source = board ? SOURCES[board.provider as keyof typeof SOURCES] : undefined;
  if (!board || !source) return { ok: false, error: "That board can’t be probed." };

  try {
    const jobs = await source.fetch(
      { board: board.board, region: board.region, companyName: board.company_name },
      {
        http: createHttp({ userAgent: `VouchBot/1.0 (+${publicEnv.appUrl}/bot)` }),
        isKnown: () => true,
        takeDetail: () => false,
        markPartial: () => undefined,
        // One page of a long listing is enough to know it answers.
        slice: { offset: 0, maxPages: 1, next: () => undefined },
      },
    );
    return { ok: true, message: `Answered with ${jobs.length} listed jobs` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message.slice(0, 200) : "No answer." };
  }
}

/** Retired boards are kept, and their open jobs close. */
export async function retireBoard(boardId: string): Promise<Result> {
  if (!id.safeParse(boardId).success) return { ok: false, error: "Unknown board." };
  const limited = await guard();
  if (limited) return limited;

  const db = createAdminClient();
  const retired = await db.from("boards").update({ status: "retired" }).eq("id", boardId);
  const closed = retired.error ? retired : await db.rpc("ingest_close_missing", { target_board: boardId, seen: [] });
  if (closed.error) {
    logError("retire_board", { boardId, code: closed.error.code });
    return { ok: false, error: "Couldn’t retire it." };
  }
  revalidatePath("/admin/boards");
  return { ok: true, message: "Retired" };
}
