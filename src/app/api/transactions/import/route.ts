import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

type ImportDraft = {
  row_index: number;
  transaction_type: "income" | "expense";
  amount_major: string;
  description: string;
  category?: string | null;
  occurred_on: string;
};

function toMinorUnits(value: string): number | null {
  const normalised = value.replace(/[₦$£€, \s]/g, "");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(normalised)) return null;
  const [whole, fraction = ""] = normalised.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "You must be signed in to import transactions." }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid import request." }, { status: 400 });
    }
    const payload = body as Record<string, unknown>;
    const drafts = payload.transactions;
    const fileHash = payload.file_hash;
    const tableName = payload.table_name;
    if (!Array.isArray(drafts) || drafts.length < 1 || drafts.length > 2500 ||
        typeof fileHash !== "string" || !/^[a-f0-9]{64}$/.test(fileHash) ||
        typeof tableName !== "string" || !tableName.trim() || tableName.length > 200) {
      return NextResponse.json({ error: "The import must contain 1–2,500 rows from a valid spreadsheet table." }, { status: 400 });
    }

    const rows = [];
    for (const item of drafts) {
      if (!item || typeof item !== "object") {
        return NextResponse.json({ error: "An imported row is invalid." }, { status: 400 });
      }
      const draft = item as Partial<ImportDraft>;
      const amountMinor = typeof draft.amount_major === "string" ? toMinorUnits(draft.amount_major) : null;
      if (
        !Number.isInteger(draft.row_index) || (draft.row_index ?? -1) < 0 ||
        (draft.transaction_type !== "income" && draft.transaction_type !== "expense") ||
        amountMinor === null ||
        typeof draft.description !== "string" || !draft.description.trim() || draft.description.length > 160 ||
        typeof draft.occurred_on !== "string" || !isDate(draft.occurred_on) ||
        !(draft.category === undefined || draft.category === null || (typeof draft.category === "string" && draft.category.length <= 60))
      ) {
        return NextResponse.json({ error: "Some rows have missing or invalid values. Correct or exclude them before importing." }, { status: 400 });
      }

      const dedupeKey = createHash("sha256")
        .update([user.id, fileHash, tableName, draft.row_index, draft.transaction_type, amountMinor, draft.description.trim(), draft.occurred_on, draft.category?.trim() || "Other"].join("|"))
        .digest("hex");
      rows.push({
        user_id: user.id,
        transaction_type: draft.transaction_type,
        amount_minor: amountMinor,
        currency: "NGN",
        description: draft.description.trim(),
        category: draft.category?.trim() || "Other",
        occurred_on: draft.occurred_on,
        source: "spreadsheet",
        source_reference: fileHash,
        dedupe_key: dedupeKey,
      });
    }

    let inserted = 0;
    for (let start = 0; start < rows.length; start += 100) {
      const batch = rows.slice(start, start + 100);
      const { data, error } = await supabase
        .from("transactions")
        .upsert(batch, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
        .select("id");
      if (error) {
        return NextResponse.json({ error: "The import stopped before all rows were saved. Please retry; already imported rows will not be duplicated." }, { status: 500 });
      }
      inserted += data?.length ?? 0;
    }

    return NextResponse.json({
      imported: inserted,
      duplicates_skipped: rows.length - inserted,
      total: rows.length,
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to import this spreadsheet right now. Please try again." }, { status: 500 });
  }
}
