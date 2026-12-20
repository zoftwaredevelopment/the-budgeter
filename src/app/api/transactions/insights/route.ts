import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

type TransactionRow = {
  description: string;
  category: string | null;
  amount_minor: number | string;
  transaction_type: "income" | "expense";
  occurred_on: string;
};

function majorUnits(minor: bigint): string {
  const sign = minor < BigInt(0) ? "-" : "";
  const absolute = minor < BigInt(0) ? -minor : minor;
  const whole = absolute / BigInt(100);
  const fraction = (absolute % BigInt(100)).toString().padStart(2, "0");
  return sign + whole.toString() + "." + fraction;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to ask Budgie about your records." }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || typeof (body as Record<string, unknown>).question !== "string") {
      return NextResponse.json({ error: "Enter a question about your transactions." }, { status: 400 });
    }
    const question = ((body as { question: string }).question).trim();
    if (!question || question.length > 1000) {
      return NextResponse.json({ error: "Your question must contain between 1 and 1,000 characters." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("transactions")
      .select("description,category,amount_minor,transaction_type,occurred_on")
      .order("occurred_on", { ascending: false })
      .limit(1000);

    if (error) {
      return NextResponse.json({ error: "Your transactions could not be loaded. Please try again." }, { status: 500 });
    }

    const rows = (data ?? []) as TransactionRow[];
    if (rows.length === 0) {
      return NextResponse.json({
        answer: "There are no transactions in your records yet, so I don't have any data to analyse. Add a few transactions first, then ask me again.",
      }, { headers: { "Cache-Control": "no-store" } });
    }

    let income = BigInt(0);
    let expenses = BigInt(0);
    const categories = new Map<string, bigint>();
    const months = new Map<string, { income: bigint; expenses: bigint; categories: Map<string, bigint> }>();
    for (const row of rows) {
      const amount = BigInt(String(row.amount_minor));
      const category = row.category?.trim() || "Uncategorised";
      const month = row.occurred_on.slice(0, 7);
      const monthly = months.get(month) ?? { income: BigInt(0), expenses: BigInt(0), categories: new Map<string, bigint>() };
      if (row.transaction_type === "income") {
        income += amount;
        monthly.income += amount;
      } else {
        expenses += amount;
        categories.set(category, (categories.get(category) ?? BigInt(0)) + amount);
        monthly.expenses += amount;
        monthly.categories.set(category, (monthly.categories.get(category) ?? BigInt(0)) + amount);
      }
      months.set(month, monthly);
    }

    const categorySummary = [...categories.entries()]
      .map(([category, amount]) => ({ category, expenses_ngn: majorUnits(amount) }))
      .sort((a, b) => (BigInt(b.expenses_ngn.replace(".", "")) > BigInt(a.expenses_ngn.replace(".", "")) ? 1 : BigInt(b.expenses_ngn.replace(".", "")) < BigInt(a.expenses_ngn.replace(".", "")) ? -1 : 0))
      .slice(0, 20);
    const monthlySummary = [...months.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 24)
      .map(([month, totals]) => ({
        month,
        income_ngn: majorUnits(totals.income),
        expenses_ngn: majorUnits(totals.expenses),
        net_ngn: majorUnits(totals.income - totals.expenses),
        expense_categories: [...totals.categories.entries()]
          .map(([category, amount]) => ({ category, expenses_ngn: majorUnits(amount) }))
          .sort((a, b) => Number(b.expenses_ngn) - Number(a.expenses_ngn)),
      }));

    const dataset = {
      records_analysed: rows.length,
      record_limit: 1000,
      earliest_date_in_loaded_records: rows.reduce((min, row) => row.occurred_on < min ? row.occurred_on : min, rows[0].occurred_on),
      latest_date_in_loaded_records: rows.reduce((max, row) => row.occurred_on > max ? row.occurred_on : max, rows[0].occurred_on),
      all_loaded_records_income_ngn: majorUnits(income),
      all_loaded_records_expenses_ngn: majorUnits(expenses),
      all_loaded_records_net_ngn: majorUnits(income - expenses),
      expense_categories: categorySummary,
      monthly_totals: monthlySummary,
      recent_transactions: rows.slice(0, 100).map(row => ({
        date: row.occurred_on,
        type: row.transaction_type,
        amount_ngn: majorUnits(BigInt(String(row.amount_minor))),
        description: row.description,
        category: row.category || "Uncategorised",
      })),
    };

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Budgie is not configured right now." }, { status: 503 });
    }

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        max_completion_tokens: 700,
        messages: [
          {
            role: "system",
            content: [
              "You are Budgie, a careful personal-finance assistant.",
              "Answer the user's question using only the supplied transaction dataset.",
              "All amounts and aggregates in the dataset were calculated by trusted application code. Do not recalculate or contradict those aggregates.",
              "Use monthly_totals for month-specific questions and expense_categories for category comparisons.",
              "Do not invent transactions, dates, merchants, motives, or financial facts. If the dataset does not contain enough information, say so plainly.",
              "The loaded dataset contains at most 1,000 of the user's most recent transactions. State this limitation when it matters, and never imply the records are a complete picture beyond the loaded date range.",
              "Keep the answer concise, readable, non-judgemental, and specific. Use NGN for currency.",
            ].join(" "),
          },
          { role: "user", content: "Question: " + question + "\n\nVerified transaction data (JSON):\n" + JSON.stringify(dataset) },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!response.ok) {
      return NextResponse.json({
        error: response.status === 429
          ? "Budgie has reached the AI service usage limit. Please try again later."
          : "Budgie could not analyse your records right now. Please try again.",
      }, { status: response.status === 429 ? 429 : 502 });
    }

    const payload: unknown = await response.json();
    const answer = (payload as { choices?: Array<{ message?: { content?: unknown } }> })
      .choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      return NextResponse.json({ error: "Budgie returned an empty answer. Please try again." }, { status: 502 });
    }

    return NextResponse.json({ answer: answer.trim() }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Budgie could not process that question right now. Please try again." }, { status: 500 });
  }
}
