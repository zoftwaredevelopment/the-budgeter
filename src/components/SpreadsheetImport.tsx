"use client";

import { useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Check, FileSpreadsheet, LoaderCircle, Upload, X } from "lucide-react";

type TableData = { name: string; rows: unknown[][]; truncated: boolean };
type ParsedFile = { filename: string; file_hash: string; tables: TableData[] };
type Field = "date" | "description" | "amount" | "type" | "category";
type ImportRow = {
  row_index: number;
  transaction_type: "income" | "expense";
  amount_major: string;
  description: string;
  category: string | null;
  occurred_on: string;
};

const categories = ["Housing", "Food & drink", "Transport", "Shopping", "Bills & utilities", "Health", "Salary", "Other"];
const normalise = (value: unknown) => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
const detect = (headers: string[], field: Field) => {
  const aliases: Record<Field, string[]> = {
    date: ["date", "transactiondate", "occurredon", "posteddate", "time"],
    description: ["description", "details", "narration", "merchant", "payee", "transaction", "particulars"],
    amount: ["amount", "value", "total", "transactionamount"],
    type: ["type", "transactiontype", "debitcredit", "direction"],
    category: ["category", "typecategory", "expensecategory"],
  };
  return headers.findIndex(header => aliases[field].includes(normalise(header)));
};
const dateValue = (value: unknown): string | null => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const dmy = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]), month = Number(dmy[2]), year = Number(dmy[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return null;
};
const amountValue = (value: unknown) => { const raw = String(value ?? "").trim(); if (/[£$€]|\\b(USD|GBP|EUR)\\b/i.test(raw)) return ""; return raw.replace(/₦|NGN|[,\\s\\u00a0]/gi, ""); };

export default function SpreadsheetImport({
  supabase,
  onClose,
  onImported,
}: {
  supabase: SupabaseClient;
  onClose: () => void;
  onImported: (result: { imported: number; duplicates_skipped: number }) => void;
}) {
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [tableIndex, setTableIndex] = useState(0);
  const [mapping, setMapping] = useState<Record<Field, number>>({ date: -1, description: -1, amount: -1, type: -1, category: -1 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);

  const table = parsed?.tables[tableIndex];
  const headers = useMemo(() => (table?.rows[0] ?? []).map((v, i) => String(v ?? "").trim() || "Column " + (i + 1)), [table]);
  const drafts = useMemo(() => {
    if (!table || mapping.date < 0 || mapping.description < 0 || mapping.amount < 0) return [];
    return table.rows.slice(1).flatMap((row, index) => {
      const rawAmount = amountValue(row[mapping.amount]);
      const negative = rawAmount.startsWith("-");
      const amount = rawAmount.replace(/^-/, "");
      const description = String(row[mapping.description] ?? "").trim();
      const occurred_on = dateValue(row[mapping.date]);
      if (!description || !occurred_on || !/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return [];
      const rawType = mapping.type >= 0 ? normalise(row[mapping.type]) : "";
      const transaction_type = /income|credit|received|deposit|inflow/.test(rawType) ? "income"
        : /expense|debit|spent|withdrawal|outflow/.test(rawType) ? "expense"
        : negative ? "income" : "expense";
      const rawCategory = mapping.category >= 0 ? String(row[mapping.category] ?? "").trim() : "";
      const category = categories.find(c => normalise(c) === normalise(rawCategory)) ?? null;
      return [{
        row_index: index + 1,
        transaction_type,
        amount_major: amount,
        description: description.slice(0, 160),
        category,
        occurred_on,
      } satisfies ImportRow];
    });
  }, [table, mapping]);

  const setField = (field: Field, value: number) => setMapping(current => ({ ...current, [field]: value }));

  async function parseFile(selected: File) {
    setParsed(null);
    setError("");
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Your session has expired. Sign in again.");
      const form = new FormData();
      form.append("file", selected);
      const response = await fetch("/api/parse_spreadsheet", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.access_token },
        body: form,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not read this spreadsheet.");
      const result = payload as ParsedFile;
      if (!result.tables?.length) throw new Error("No tables were found in this file.");
      setParsed(result);
      setTableIndex(0);
      const firstHeaders = (result.tables[0].rows[0] ?? []).map(String);
      setMapping({
        date: detect(firstHeaders, "date"),
        description: detect(firstHeaders, "description"),
        amount: detect(firstHeaders, "amount"),
        type: detect(firstHeaders, "type"),
        category: detect(firstHeaders, "category"),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read this spreadsheet.");
    } finally {
      setBusy(false);
    }
  }

  function changeTable(index: number) {
    setTableIndex(index);
    const nextHeaders = (parsed?.tables[index]?.rows[0] ?? []).map(String);
    setMapping({
      date: detect(nextHeaders, "date"),
      description: detect(nextHeaders, "description"),
      amount: detect(nextHeaders, "amount"),
      type: detect(nextHeaders, "type"),
      category: detect(nextHeaders, "category"),
    });
  }

  async function importRows() {
    if (!parsed || !table || drafts.length === 0) return;
    setImporting(true);
    setError("");
    try {
      const response = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_hash: parsed.file_hash,
          table_name: table.name,
          transactions: drafts,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Import failed.");
      onImported({ imported: payload.imported ?? 0, duplicates_skipped: payload.duplicates_skipped ?? 0 });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Import failed. Please try again.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="backdrop import-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <header className="dialog-head">
          <div><small>HISTORICAL DATA</small><h2 id="import-title">Import spreadsheet</h2></div>
          <button type="button" onClick={onClose} aria-label="Close import"><X size={19}/></button>
        </header>
        <p className="import-copy">Bring your existing transaction history into The Budgeter. Your file is parsed for this import and is not stored. This first version imports amounts as NGN; rows marked in another currency are skipped rather than converted.</p>
        {!parsed && (
          <label className="spreadsheet-drop">
            {busy ? <LoaderCircle className="spin" size={25}/> : <FileSpreadsheet size={25}/>}
            <b>{busy ? "Reading your spreadsheet…" : "Choose a spreadsheet"}</b>
            <span>Excel .xlsx · CSV .csv · Apple Numbers .numbers</span>
            <input type="file" accept=".xlsx,.csv,.numbers" disabled={busy} onChange={event => {
              const selected = event.target.files?.[0];
              if (selected) void parseFile(selected);
              event.currentTarget.value = "";
            }}/>
          </label>
        )}
        {parsed && table && (
          <>
            <div className="import-file"><FileSpreadsheet size={18}/><span>{parsed.filename}</span><button type="button" onClick={() => { setParsed(null); setError(""); }}>Choose another</button></div>
            {parsed.tables.length > 1 && <label className="import-label">Choose a sheet or table<select value={tableIndex} onChange={event => changeTable(Number(event.target.value))}>{parsed.tables.map((item, index) => <option value={index} key={item.name}>{item.name}</option>)}</select></label>}
            <div className="import-map">
              <b>Match your columns</b>
              <p>Choose which columns contain each transaction detail.</p>
              {(["date", "description", "amount", "type", "category"] as Field[]).map(field => (
                <label key={field}>{field === "date" ? "Date" : field === "description" ? "Description" : field === "amount" ? "Amount" : field === "type" ? "Income / expense (optional)" : "Category (optional)"}
                  <select value={mapping[field]} onChange={event => setField(field, Number(event.target.value))}>
                    <option value={-1}>Not mapped</option>
                    {headers.map((header, index) => <option value={index} key={index}>{header}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="import-summary">
              <b>{drafts.length.toLocaleString()} rows ready</b>
              <span>{Math.max(0, table.rows.length - 1 - drafts.length).toLocaleString()} rows will be skipped because required values are missing or invalid.</span>
              {table.truncated && <span className="import-warning">This table exceeds the 2,500-row preview limit. Export a smaller range and import the rest separately.</span>}
              {mapping.type < 0 && <span>Without a type column, negative amounts are treated as income and positive amounts as expenses.</span>}
              {mapping.category < 0 && <span>Unmapped categories will be saved as Other.</span>}
            </div>
            <div className="import-preview">
              <b>Preview · first 6 rows</b>
              <div className="import-preview-scroll">
                <table><thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Amount</th><th>Category</th></tr></thead>
                  <tbody>{drafts.slice(0, 6).map(row => <tr key={row.row_index}><td>{row.occurred_on}</td><td>{row.description}</td><td>{row.transaction_type}</td><td>{row.amount_major}</td><td>{row.category ?? "Other"}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
            <footer className="import-actions">
              <button type="button" className="secondary" onClick={onClose}>Cancel</button>
              <button type="button" className="primary" disabled={importing || drafts.length === 0 || table.truncated} onClick={() => void importRows()}><Upload size={16}/>{importing ? "Importing…" : "Import " + drafts.length.toLocaleString() + " transactions"}</button>
            </footer>
          </>
        )}
        {error && <p className="auth-message" role="alert">{error}</p>}
        <p className="import-privacy"><Check size={14}/> Nothing is saved until you confirm the import.</p>
      </section>
    </div>
  );
}
