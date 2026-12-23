import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const supportedCurrencies = new Set(["NGN","USD","GBP","EUR","CAD","AUD","ZAR","GHS","KES"]);

const responseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    intent: {
      type: "string",
      enum: ["create_transaction", "clarify", "not_a_transaction"],
    },
    transactions: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          transaction_type: {
            type: ["string", "null"],
            enum: ["income", "expense", null],
          },
          amount_major: { type: ["string", "null"] },
          currency: { type: ["string", "null"], enum: ["NGN","USD","GBP","EUR","CAD","AUD","ZAR","GHS","KES",null] },
          description: { type: ["string", "null"] },
          category: { type: ["string", "null"], enum: ["Housing", "Food & drink", "Transport", "Shopping", "Bills & utilities", "Health", "Salary", "Other", null] },
          occurred_on: { type: ["string", "null"] },
        },
        required: [
          "transaction_type",
          "amount_major",
          "currency",
          "description",
          "category",
          "occurred_on",
        ],
      },
    },
    clarification_question: { type: ["string", "null"] },
  },
  required: ["intent", "transactions", "clarification_question"],
} as const;

type Draft = {
  transaction_type: "income" | "expense" | null;
  amount_major: string | null;
  currency: string | null;
  description: string | null;
  category: string | null;
  occurred_on: string | null;
};

type Interpretation = {
  intent: "create_transaction" | "clarify" | "not_a_transaction";
  transactions: Draft[];
  clarification_question: string | null;
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateInterpretation(value: unknown): Interpretation | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  if (
    !["create_transaction", "clarify", "not_a_transaction"].includes(String(result.intent)) ||
    !Array.isArray(result.transactions) ||
    result.transactions.length > 10 ||
    !(result.clarification_question === null || typeof result.clarification_question === "string")
  ) return null;

  const allowedCategories = new Set(["Housing","Food & drink","Transport","Shopping","Bills & utilities","Health","Salary","Other"]);
  const transactions: Draft[] = [];
  for (const item of result.transactions) {
    if (!item || typeof item !== "object") return null;
    const draft = item as Record<string, unknown>;
    const type = draft.transaction_type;
    const amount = draft.amount_major;
    const currency = draft.currency;
    const description = draft.description;
    const category = draft.category;
    const occurredOn = draft.occurred_on;

    if (
      !(type === null || type === "income" || type === "expense") ||
      !(amount === null || (typeof amount === "string" && /^\d{1,12}(\.\d{1,2})?$/.test(amount))) ||
      !(currency === null || (typeof currency === "string" && supportedCurrencies.has(currency))) ||
      !(description === null || (typeof description === "string" && description.length <= 160)) ||
      !(category === null || (typeof category === "string" && allowedCategories.has(category))) ||
      !(occurredOn === null || (typeof occurredOn === "string" && isValidDate(occurredOn)))
    ) return null;

    if (amount !== null && Number(amount) <= 0) return null;
    transactions.push({
      transaction_type: type,
      amount_major: amount,
      currency,
      description: description?.trim() || null,
      category: category?.trim() || null,
      occurred_on: occurredOn,
    });
  }

  return {
    intent: result.intent as Interpretation["intent"],
    transactions,
    clarification_question: result.clarification_question as string | null,
  };
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "You must be signed in to interpret a transaction." }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || typeof (body as Record<string, unknown>).message !== "string") {
      return NextResponse.json({ error: "Send a transaction description in the message field." }, { status: 400 });
    }

    const message = ((body as { message: string }).message).trim();
    if (!message || message.length > 2000) {
      return NextResponse.json({ error: "Your message must contain between 1 and 2,000 characters." }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "AI interpretation is not configured yet." }, { status: 503 });
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lagos",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        max_completion_tokens: 1200,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "budgeter_transaction_interpretation",
            strict: true,
            schema: responseSchema,
          },
        },
        messages: [
          {
            role: "system",
            content: [
              "You interpret a user's natural-language message into proposed personal-finance transactions.",
              `The current date in Africa/Lagos is ${today}. Use it only when the user says today, yesterday, or another resolvable relative date.`,
              "The user's default currency is NGN. Return NGN when the user gives an amount without naming a currency. When the user explicitly names a currency, return its supported three-letter ISO code from NGN, USD, GBP, EUR, CAD, AUD, ZAR, GHS, or KES. If the user names an unsupported currency, ask for clarification instead of guessing or converting. Never convert the amount during transaction capture.",
              "Never invent an amount, transaction type, merchant, purpose, or date. Leave unknown fields null.",
              "Use expense for money spent and income for money received only when the wording supports that interpretation.",
              "Keep description as a short, faithful label for what happened; do not turn the description into a category. Classify each transaction into exactly one of these existing categories when supported: Housing, Food & drink, Transport, Shopping, Bills & utilities, Health, Salary, Other. Infer semantically from the description and surrounding wording: fuel/petrol/taxi/bus fares -> Transport; groceries/restaurant/food -> Food & drink; rent -> Housing; electricity/water/internet/airtime bills -> Bills & utilities; medicine/clinic -> Health; clothes/electronics/household purchases -> Shopping; salary/wages -> Salary. These are examples, not exhaustive keyword rules. Never copy the description into category. Use Other only when the transaction is clear but none of the categories fit; use null when the meaning is too unclear to classify safely.",
              "Amounts must be exact decimal strings in major currency units, with no commas or currency symbols.",
              "Split clearly distinct transactions into separate entries. A correction to a transaction is not a new transaction unless the user clearly describes another transaction.",
              "If essential details are missing or the message is ambiguous, set intent to clarify and ask one concise question.",
              "If the message is not an attempt to record a transaction, set intent to not_a_transaction and return an empty transactions array.",
            ].join(" "),
          },
          { role: "user", content: message },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!groqResponse.ok) {
      // Do not return provider response bodies; they may contain implementation details.
      return NextResponse.json(
        { error: groqResponse.status === 429
          ? "The AI service is temporarily at its usage limit. Please try again later."
          : "The AI service could not interpret that message. Please try again." },
        { status: groqResponse.status === 429 ? 429 : 502 },
      );
    }

    const payload: unknown = await groqResponse.json();
    const choices = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices;
    const content = choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return NextResponse.json({ error: "The AI returned an empty response. Please try again." }, { status: 502 });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      return NextResponse.json({ error: "The AI returned an unreadable response. Please try again." }, { status: 502 });
    }

    const interpretation = validateInterpretation(parsed);
    if (!interpretation) {
      return NextResponse.json({ error: "The AI response did not pass validation. Please try rephrasing." }, { status: 502 });
    }

    return NextResponse.json(interpretation, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Unable to process the request right now. Please try again." }, { status: 500 });
  }
}
