"use client";

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowDownLeft, ArrowUpRight, Bell, ChevronDown, CircleHelp, Command,
  CreditCard, LayoutDashboard, Plus, Search, Settings2, Sparkles,
  Wallet,
} from 'lucide-react';

type Transaction = {
  id: string;
  description: string;
  category: string;
  amount: number;
  type: 'income' | 'expense';
  date: string;
};

const categories = ['Food & dining', 'Transport', 'Shopping', 'Bills & utilities', 'Housing', 'Health', 'Salary', 'Other'];
const money = (amount: number) => new Intl.NumberFormat('en-NG', {
  style: 'currency', currency: 'NGN', maximumFractionDigits: 2,
}).format(amount);

export default function Home() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Food & dining');
  const [date, setDate] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState('');

  const totals = useMemo(() => transactions.reduce((acc, item) => {
    if (item.type === 'income') acc.income += item.amount;
    else acc.expenses += item.amount;
    return acc;
  }, { income: 0, expenses: 0 }), [transactions]);

  const filtered = transactions.filter((item) =>
    (item.description + ' ' + item.category).toLowerCase().includes(query.toLowerCase())
  );
  const visibleTransactions = showAll ? filtered : filtered.slice(0, 5);

  function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0 || !description.trim()) return;
    const newTransaction: Transaction = {
      id: crypto.randomUUID(),
      description: description.trim(),
      category,
      amount: parsed,
      type,
      date,
    };
    setTransactions((current) => [newTransaction, ...current]);
    setAmount('');
    setDescription('');
    setNotice('Transaction added to this preview.');
    window.setTimeout(() => setNotice(''), 2600);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="flex items-center gap-3 px-2 mb-12">
          <div className="brand-mark"><Wallet size={19} strokeWidth={2.2} /></div>
          <span className="brand-name text-[17px] font-bold tracking-tight">the budgeter<span className="text-emerald-600">.</span></span>
        </div>
        <p className="sidebar-caption px-3 mb-3 text-[10px] font-bold tracking-[.16em] text-slate-400">WORKSPACE</p>
        <nav className="space-y-1">
          <a className="nav-link active" href="#overview"><LayoutDashboard size={17}/><span className="nav-text">Overview</span></a>
          <a className="nav-link" href="#transactions"><CreditCard size={17}/><span className="nav-text">Transactions</span></a>
          <a className="nav-link" href="#insights"><Sparkles size={17}/><span className="nav-text">Money insights</span></a>
        </nav>
        <div className="mt-auto">
          <div className="rounded-2xl bg-[#f4f8f3] p-4 mb-5 sidebar-caption">
            <div className="mb-2 flex items-center gap-2 text-emerald-800"><Sparkles size={15}/><span className="text-xs font-bold">A clearer picture</span></div>
            <p className="text-[11px] leading-relaxed text-slate-500">Your money tells a story. We’re making it easier to understand.</p>
          </div>
          <a className="nav-link" href="#settings"><Settings2 size={17}/><span className="nav-text">Settings</span></a>
          <div className="mt-5 flex items-center gap-3 border-t border-slate-100 px-2 pt-5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e8f1e9] text-xs font-bold text-emerald-800">Y</div>
            <div className="profile-copy min-w-0"><p className="text-xs font-bold text-slate-700">Your workspace</p><p className="mt-0.5 text-[10px] text-slate-400">Personal account</p></div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="mb-9 flex items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-medium text-slate-400">PERSONAL FINANCE / OVERVIEW</p>
            <h1 className="text-[26px] font-bold tracking-tight text-[#1b2b22]">Good morning<span className="text-emerald-700">.</span></h1>
            <p className="mt-1 text-sm text-slate-500">A little more clarity, one transaction at a time.</p>
          </div>
          <div className="flex items-center gap-2">
            <button aria-label="Help" className="hidden h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 sm:grid"><CircleHelp size={17}/></button>
            <button aria-label="Notifications" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500"><Bell size={17}/></button>
            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 sm:flex">This month <ChevronDown size={14}/></div>
          </div>
        </header>

        <section id="overview" className="mb-7 grid gap-4 lg:grid-cols-[1.55fr_1fr_1fr]">
          <div className="relative overflow-hidden rounded-[20px] bg-[#1d6348] p-6 text-white shadow-sm">
            <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full border border-white/10"/>
            <div className="absolute -right-2 -top-5 h-32 w-32 rounded-full border border-white/10"/>
            <div className="relative">
              <div className="mb-5 flex items-center gap-2 text-[11px] font-semibold text-emerald-100"><Wallet size={15}/> TOTAL NET MOVEMENT</div>
              <p className="text-[32px] font-bold tracking-tight">{money(totals.income - totals.expenses)}</p>
              <p className="mt-2 text-xs text-emerald-100/75">Income minus expenses in this preview</p>
              <div className="mt-7 flex items-center gap-2 text-[11px] text-emerald-50"><span className="h-1.5 w-1.5 rounded-full bg-emerald-200"/> Your financial snapshot</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="mb-5 flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Money in</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700"><ArrowDownLeft size={17}/></span></div>
            <p className="text-[23px] font-bold tracking-tight text-[#23352a]">{money(totals.income)}</p>
            <p className="mt-2 text-[11px] text-slate-400">Recorded income</p>
          </div>
          <div className="metric-card">
            <div className="mb-5 flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Money out</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-orange-50 text-orange-600"><ArrowUpRight size={17}/></span></div>
            <p className="text-[23px] font-bold tracking-tight text-[#23352a]">{money(totals.expenses)}</p>
            <p className="mt-2 text-[11px] text-slate-400">Recorded expenses</p>
          </div>
        </section>

        <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(330px,.85fr)]">
          <div id="transactions" className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
              <div><h2 className="text-[15px] font-bold text-[#24352a]">Recent transactions</h2><p className="mt-1 text-[11px] text-slate-400">Your money, clearly accounted for.</p></div>
              <button onClick={() => document.getElementById('transaction-form')?.scrollIntoView({behavior:'smooth'})} className="flex items-center gap-1.5 rounded-lg bg-[#edf6ef] px-3 py-2 text-[11px] font-bold text-emerald-800 hover:bg-[#dff0e4]"><Plus size={14}/> Add new</button>
            </div>
            <div className="border-b border-slate-100 px-5 py-3 sm:px-6">
              <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(e) => setQuery(e.target.value)} className="w-full rounded-lg bg-[#f8faf7] py-2.5 pl-9 pr-3 text-xs outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-100" placeholder="Search transactions or categories..."/></div>
            </div>
            {visibleTransactions.length ? <div className="divide-y divide-slate-50">
              {visibleTransactions.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.type === 'income' ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-600'}`}>{item.type === 'income' ? <ArrowDownLeft size={17}/> : <ArrowUpRight size={17}/>}</div>
                  <div className="min-w-0"><p className="truncate text-xs font-bold text-slate-700">{item.description}</p><p className="mt-1 text-[10px] text-slate-400">{item.category} · {item.date}</p></div>
                </div>
                <p className={`shrink-0 text-xs font-bold ${item.type === 'income' ? 'text-emerald-700' : 'text-slate-700'}`}>{item.type === 'income' ? '+' : '−'}{money(item.amount)}</p>
              </div>)}
            </div> : <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-slate-50 text-slate-400"><CreditCard size={19}/></div>
              <p className="text-xs font-bold text-slate-600">{query ? 'No matching transactions' : 'Your story starts here'}</p>
              <p className="mx-auto mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-400">{query ? 'Try a different search term.' : 'Add your first transaction and start seeing your money more clearly.'}</p>
            </div>}
            {filtered.length > 5 && <button onClick={() => setShowAll(!showAll)} className="w-full border-t border-slate-100 py-3 text-[11px] font-bold text-emerald-700 hover:bg-slate-50">{showAll ? 'Show less' : 'View all transactions'}</button>}
          </div>

          <div className="space-y-5">
            <form id="transaction-form" onSubmit={addTransaction} className="panel p-5 sm:p-6">
              <div className="mb-5 flex items-start justify-between">
                <div><h2 className="text-[15px] font-bold text-[#24352a]">Quick entry</h2><p className="mt-1 text-[11px] text-slate-400">Capture it now. Organise it as you go.</p></div>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#edf6ef] text-emerald-700"><Plus size={17}/></span>
              </div>
              <div className="mb-5 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => {setType('expense');setCategory('Food & dining');}} className={`type-choice ${type === 'expense' ? 'selected-expense' : ''}`}>− Expense</button>
                <button type="button" onClick={() => {setType('income');setCategory('Salary');}} className={`type-choice ${type === 'income' ? 'selected-income' : ''}`}>＋ Income</button>
              </div>
              <div className="mb-4">
                <label className="field-label" htmlFor="amount">Amount</label>
                <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">₦</span><input id="amount" required min="0.01" step="0.01" type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="field pl-8 text-lg font-bold" placeholder="0.00"/></div>
              </div>
              <div className="mb-4"><label className="field-label" htmlFor="description">What was it for?</label><input id="description" required value={description} onChange={(e) => setDescription(e.target.value)} className="field text-sm" placeholder={type === 'income' ? 'e.g. Monthly salary' : 'e.g. Lunch with colleagues'}/></div>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div><label className="field-label" htmlFor="category">Category</label><select id="category" value={category} onChange={(e) => setCategory(e.target.value)} className="field text-xs">{categories.filter((c) => type === 'income' ? ['Salary','Other'].includes(c) : c !== 'Salary').map((c) => <option key={c}>{c}</option>)}</select></div>
                <div><label className="field-label" htmlFor="date">Date</label><input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field text-xs"/></div>
              </div>
              <button type="submit" className="primary-btn w-full"><Plus size={15}/> Add transaction</button>
              {notice && <p role="status" className="mt-3 text-center text-[11px] font-semibold text-emerald-700">{notice}</p>}
              <p className="mt-3 text-center text-[10px] text-slate-400">Preview only — entries reset when you refresh.</p>
            </form>

            <div id="insights" className="overflow-hidden rounded-[19px] bg-[#eaf2e9] p-5">
              <div className="mb-3 flex items-center gap-2 text-emerald-800"><Sparkles size={16}/><span className="text-xs font-bold">A note on your money</span></div>
              <p className="text-[12px] leading-relaxed text-[#526b59]">Your most useful financial insights will come from the patterns in your own transactions. Start recording a few, and we’ll have something meaningful to explore.</p>
              <div className="mt-4 flex items-center gap-1.5 text-[10px] font-bold text-emerald-800"><Command size={12}/> Intelligence built around your data</div>
            </div>
          </div>
        </section>
        <footer className="mt-9 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400"><span>THE BUDGETER · EARLY PREVIEW</span><span>Built for a clearer relationship with money.</span></footer>
      </main>
    </div>
  );
}
