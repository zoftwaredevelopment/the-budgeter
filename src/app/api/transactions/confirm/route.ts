import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type ConfirmedDraft = {
  transaction_type: "income" | "expense";
  amount_major: string;
  currency: "NGN";
  description: string;
  category: string | null;
  occurred_on: string;
};

function toMinorUnits(value: string): number | null {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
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
      return NextResponse.json({ error: "You must be signed in to save transactions." }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !Array.isArray((body as Record<string, unknown>).transactions)) {
      return NextResponse.json({ error: "A transactions array is required." }, { status: 400 });
    }

    const drafts = (body as { transactions: unknown[] }).transactions;
    if (drafts.length < 1 || drafts.length > 10) {
      return NextResponse.json({ error: "Save between 1 and 10 transactions at a time." }, { status: 400 });
    }

    const rows = [];
    for (const item of drafts) {
      if (!item || typeof item !== "object") {
        return NextResponse.json({ error: "One of the transaction drafts is invalid." }, { status: 400 });
      }
      const draft = item as Record<string, unknown>;
      const type = draft.transaction_type;
      const amount = draft.amount_major;
      const currency = draft.currency;
      const description = draft.description;
      const category = draft.category;
      const occurredOn = draft.occurred_on;

      if (
        (type !== "income" && type !== "expense") ||
        typeof amount !== "string" ||
        currency !== "NGN" ||
        typeof description !== "string" ||
        !description.trim() ||
        description.length > 160 ||
        !(category === null || (typeof category === "string" && category.length <= 60)) ||
        typeof occurredOn !== "string" ||
        !isDate(occurredOn)
      ) {
        return NextResponse.json({ error: "One or more drafts contain missing or invalid fields. Review them and try again." }, { status: 400 });
      }

      const amountMinor = toMinorUnits(amount);
      if (amountMinor === null) {
        return NextResponse.json({ error: "Amounts must be positive and have no more than two decimal places." }, { status: 400 });
      }

      rows.push({
        user_id: user.id,
        transaction_type: type,
        amount_minor: amountMinor,
        currency: "NGN",
        description: description.trim(),
        category: category?.trim() || "Other",
        occurred_on: occurredOn,
        source: "manual",
        dedupe_key: crypto.randomUUID(),
      });
    }

    const { data, error } = await supabase
      .from("transactions")
      .insert(rows)
      .select("id,description,category,amount_minor,transaction_type,occurred_on");

    if (error) {
      return NextResponse.json({ error: "The transactions could not be saved. Please try again." }, { status: 500 });
    }

    return NextResponse.json({ transactions: data }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Unable to save transactions right now. Please try again." }, { status: 500 });
  }
}
