import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 15;

const supportedCurrencies = new Set(["NGN", "USD", "GBP", "EUR", "CAD", "AUD", "ZAR", "GHS", "KES"]);

function validAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 9_000_000_000;
}

function minorUnits(value: number): number {
  return Math.round(value * 100);
}

function localDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function latestRate(fromCurrency: string, toCurrency: string) {
  const response = await fetch(`https://open.er-api.com/v6/latest/${fromCurrency}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("The exchange-rate provider is unavailable.");
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object") throw new Error("The exchange-rate provider returned an invalid response.");
  const data = payload as { result?: string; rates?: Record<string, unknown>; time_last_update_utc?: string };
  const rate = data.rates?.[toCurrency];
  if (data.result !== "success" || typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`A reference rate for ${fromCurrency} to ${toCurrency} is not currently available.`);
  }
  return { rate, updatedAt: data.time_last_update_utc || "Provider timestamp unavailable", source: "ExchangeRate-API reference rates" };
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to use Budgie currency conversion." }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "A conversion request is required." }, { status: 400 });
    }
    const input = body as Record<string, unknown>;
    const action = input.action;
    const amount = input.amount;
    const fromCurrency = input.fromCurrency;
    const toCurrency = input.toCurrency;

    if (
      (action !== "quote" && action !== "record") ||
      !validAmount(amount) ||
      typeof fromCurrency !== "string" ||
      typeof toCurrency !== "string" ||
      !supportedCurrencies.has(fromCurrency) ||
      !supportedCurrencies.has(toCurrency) ||
      fromCurrency === toCurrency
    ) {
      return NextResponse.json({ error: "Choose a positive amount and two different supported currencies." }, { status: 400 });
    }

    if (action === "quote") {
      const quote = await latestRate(fromCurrency, toCurrency);
      return NextResponse.json({
        quote: {
          ...quote,
          convertedAmount: Math.round(amount * quote.rate * 100) / 100,
        },
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const rate = input.rate;
    const updatedAt = input.updatedAt;
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0 || typeof updatedAt !== "string" || updatedAt.length > 100) {
      return NextResponse.json({ error: "The exchange-rate quote is invalid or has expired. Get a new quote." }, { status: 400 });
    }
    const convertedAmount = Math.round(amount * rate * 100) / 100;
    const outgoingMinor = minorUnits(amount);
    const incomingMinor = minorUnits(convertedAmount);
    if (!Number.isSafeInteger(outgoingMinor) || !Number.isSafeInteger(incomingMinor) || incomingMinor <= 0) {
      return NextResponse.json({ error: "The converted amount is outside the supported range." }, { status: 400 });
    }

    const reference = `fx:${crypto.randomUUID()}`;
    const rows = [
      {
        user_id: user.id,
        transaction_type: "expense",
        amount_minor: outgoingMinor,
        currency: fromCurrency,
        description: `Currency conversion to ${toCurrency}`,
        category: "Currency exchange",
        occurred_on: localDate(),
        source: "manual",
        source_reference: reference,
        dedupe_key: `${reference}:out`,
      },
      {
        user_id: user.id,
        transaction_type: "income",
        amount_minor: incomingMinor,
        currency: toCurrency,
        description: `Currency conversion from ${fromCurrency}`,
        category: "Currency exchange",
        occurred_on: localDate(),
        source: "manual",
        source_reference: reference,
        dedupe_key: `${reference}:in`,
      },
    ];

    const { data, error } = await supabase
      .from("transactions")
      .insert(rows)
      .select("id,description,category,amount_minor,currency,transaction_type,occurred_on");

    if (error || !data) {
      return NextResponse.json({ error: "The conversion could not be recorded. Please try again." }, { status: 500 });
    }

    return NextResponse.json({ transactions: data, rate, updatedAt }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return NextResponse.json({
      error: message.startsWith("A reference rate") || message.startsWith("The exchange-rate")
        ? message
        : "Budgie could not complete the currency conversion right now. Please try again.",
    }, { status: 502 });
  }
}
