"use client";
import {useEffect,useMemo,useState} from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import SpreadsheetImport from "@/components/SpreadsheetImport";
import {ArrowDownRight,ArrowUpRight,ArrowRight,BarChart3,CalendarDays,Check,ChevronDown,Cloud,CreditCard,FileText,Home as HomeIcon,MessageSquareText,Plus,Search,Sparkles,Wallet,X,LogOut,Utensils,TrainFront,ShoppingBag,Menu,Eye,EyeOff,Trash2,Upload} from "lucide-react";
type Tx={id:string;description:string;category:string;amount:number;type:"income"|"expense";date:string};
type Page="Overview"|"Transactions"|"Ask Budgie"|"SMS import"|"Sign in"|"Create account";
const cats=["Housing","Food & drink","Transport","Shopping","Bills & utilities","Health","Salary","Other"];
const cash=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN"}).format(n);
const today=()=>new Date().toLocaleDateString("en-CA");
function Brand(){return <div className="brand"><span className="brand-mark"><BarChart3 size={19}/></span><b>The Budgeter</b></div>}
function TxList({rows,onDelete}:{rows:Tx[];onDelete:(id:string)=>void}){const pick=(c:string)=>c==="Food & drink"?Utensils:c==="Transport"?TrainFront:c==="Housing"?HomeIcon:c==="Shopping"?ShoppingBag:c==="Salary"?Wallet:FileText;return rows.length===0?<div className="empty-list"><FileText size={25}/><b>No transactions yet</b><span>Your entries will appear here once you add them.</span></div>:<div className="tx-list">{rows.map(t=>{const I=pick(t.category);return <div className="tx-row" key={t.id}><span className={"tx-icon "+(t.type==="income"?"green":"")}><I size={17}/></span><div className="tx-desc"><b>{t.description}</b><small>{t.category}</small></div><small className="tx-date">{new Date(t.date+"T12:00:00").toLocaleDateString("en-NG",{month:"short",day:"numeric"})}</small><b className={t.type==="income"?"positive":"negative"}>{t.type==="income"?"+":"−"}{cash(t.amount)}</b><button type="button" className="delete-tx" aria-label={"Delete "+t.description} title="Delete transaction" onClick={()=>onDelete(t.id)}><Trash2 size={15}/></button></div>})}</div>}
export default function Home(){
const [page,setPage]=useState<Page>("Overview"),[tx,setTx]=useState<Tx[]>([]),[dateFilter,setDateFilter]=useState<"all"|"this-month"|"last-month">("all"),[dateMenuOpen,setDateMenuOpen]=useState(false),[typeFilter,setTypeFilter]=useState<"all"|"income"|"expense">("all"),[modal,setModal]=useState(false),[importOpen,setImportOpen]=useState(false),[kind,setKind]=useState<"expense"|"income">("expense"),[amount,setAmount]=useState(""),[desc,setDesc]=useState(""),[cat,setCat]=useState("Food & drink"),[date,setDate]=useState(today()),[query,setQuery]=useState(""),[sms,setSms]=useState(""),[notice,setNotice]=useState(""),[mobile,setMobile]=useState(false),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[name,setName]=useState(""),[visible,setVisible]=useState(false),[currentUser,setCurrentUser]=useState<User|null>(null),[authReady,setAuthReady]=useState(false),[authBusy,setAuthBusy]=useState(false);

type AiDraft={transaction_type:"income"|"expense"|null;amount_major:string|null;currency:string|null;description:string|null;category:string|null;occurred_on:string|null};
const [captureText,setCaptureText]=useState("");
const [aiDrafts,setAiDrafts]=useState<AiDraft[]>([]);
const [aiQuestion,setAiQuestion]=useState("");
const [aiBusy,setAiBusy]=useState(false);
const [saveBusy,setSaveBusy]=useState(false);
const [aiError,setAiError]=useState("");
const [aiStatus,setAiStatus]=useState<"idle"|"drafts"|"clarify"|"not_transaction">("idle");
const [captureMode,setCaptureMode]=useState<"manual"|"budgie">("manual");
const [insightPrompt,setInsightPrompt]=useState("");
const [insightAnswer,setInsightAnswer]=useState("");
const [insightBusy,setInsightBusy]=useState(false);
const [insightError,setInsightError]=useState("");
const supabase=useMemo(()=>createClient(),[]);
function openAddTransaction(){const saved=window.localStorage.getItem("budgeter-capture-mode");setCaptureMode(saved==="budgie"?"budgie":"manual");setModal(true);}
function chooseCaptureMode(mode:"manual"|"budgie"){setCaptureMode(mode);window.localStorage.setItem("budgeter-capture-mode",mode);}
async function deleteTransaction(id:string){if(!window.confirm("Delete this transaction? This cannot be undone."))return;const {error}=await supabase.from("transactions").delete().eq("id",id);if(error){setNotice("Could not delete transaction: "+error.message);return;}setTx(rows=>rows.filter(row=>row.id!==id));setNotice("Transaction deleted.");}
async function interpretCapture(e:{preventDefault:()=>void}){e.preventDefault();setAiBusy(true);setAiError("");setAiQuestion("");setAiDrafts([]);setAiStatus("idle");try{const response=await fetch("/api/transactions/interpret",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:captureText})});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Could not interpret that message.");if(payload.intent==="clarify"){setAiStatus("clarify");setAiQuestion(payload.clarification_question||"Could you clarify the transaction details?");}else if(payload.intent==="not_a_transaction"){setAiStatus("not_transaction");setAiQuestion("I could not identify a transaction in that message. Try describing money received or spent.");}else{setAiDrafts(payload.transactions||[]);setAiStatus("drafts");}}catch(error){setAiError(error instanceof Error?error.message:"Something went wrong.");}finally{setAiBusy(false);}}
async function askBudgie(e:{preventDefault:()=>void}){e.preventDefault();setInsightBusy(true);setInsightError("");setInsightAnswer("");try{const response=await fetch("/api/transactions/insights",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:insightPrompt})});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Budgie could not analyse your records.");setInsightAnswer(payload.answer||"I could not find enough information in your records to answer that.");}catch(error){setInsightError(error instanceof Error?error.message:"Something went wrong.");}finally{setInsightBusy(false);}}
useEffect(()=>{
 if(!notice||page==="Sign in"||page==="Create account")return;
 const timeout=window.setTimeout(()=>setNotice(""),4000);
 return ()=>window.clearTimeout(timeout);
},[notice,page]);
useEffect(()=>{
 let alive=true;
 const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
  if(!alive)return;
  setCurrentUser(session?.user??null);
  if(!session){setTx([]);setNotice("");}
  setAuthReady(true);
  setPage(session?.user?"Overview":"Sign in");
 });
 supabase.auth.getSession().then(({data,error})=>{
  if(!alive)return;
  if(error)setNotice(error.message);
  const user=data.session?.user??null;
  setCurrentUser(user);
  setAuthReady(true);
  setPage(user?"Overview":"Sign in");
 });
 return ()=>{alive=false;subscription.unsubscribe();};
},[supabase]);
useEffect(()=>{
 if(!authReady||!currentUser)return;
 let cancelled=false;
 async function loadTransactions(){
  const {data,error}=await supabase.from("transactions").select("id,description,category,amount_minor,transaction_type,occurred_on").order("occurred_on",{ascending:false}).order("created_at",{ascending:false});
  if(cancelled)return;
  if(error){setNotice("Could not load transactions: "+error.message);return;}
  setTx((data??[]).map(row=>({id:row.id,description:row.description,category:row.category,amount:Number(row.amount_minor)/100,type:row.transaction_type,date:row.occurred_on})));
 }
 void loadTransactions();
 return ()=>{cancelled=true;};
},[authReady,currentUser,supabase]);
async function handleAuth(e:{preventDefault:()=>void}){
 e.preventDefault();
 setAuthBusy(true);setNotice("");
 try{
  if(page==="Create account"){
   const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:window.location.origin+"/auth/callback"}});
   if(error)throw error;
   if(data.session){setCurrentUser(data.user);setPage("Overview");setNotice("Your account is ready.");}
   else setNotice("Account created. Check your email to confirm your address, then sign in.");
  }else{
   const {data,error}=await supabase.auth.signInWithPassword({email,password});
   if(error)throw error;
   setCurrentUser(data.user);setPage("Overview");setNotice("Signed in successfully.");
  }
 }catch(error){setNotice(error instanceof Error?error.message:"Authentication failed.");}
 finally{setAuthBusy(false);}
}
const now=new Date();
const currentYear=now.getFullYear();
const currentMonth=now.getMonth();
const dateKey=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const monthStart=dateKey(new Date(currentYear,currentMonth,1));
const monthEnd=dateKey(new Date(currentYear,currentMonth+1,0));
const lastMonthStart=dateKey(new Date(currentYear,currentMonth-1,1));
const lastMonthEnd=dateKey(new Date(currentYear,currentMonth,0));
const monthTx=useMemo(()=>tx.filter(t=>t.date>=monthStart&&t.date<=monthEnd),[tx,monthStart,monthEnd]);
const sums=useMemo(()=>monthTx.reduce((a,t)=>{a[t.type]+=t.amount;return a},{income:0,expense:0}),[monthTx]);
const weeklyCashFlow=useMemo(()=>Array.from({length:5},(_,i)=>{
 const startDay=i*7+1;
 const endDay=Math.min(startDay+6,Number(monthEnd.slice(8,10)));
 const from=dateKey(new Date(currentYear,currentMonth,startDay));
 const to=dateKey(new Date(currentYear,currentMonth,endDay));
 const rows=monthTx.filter(t=>t.date>=from&&t.date<=to);
 return {label:`Week ${i+1}`,income:rows.filter(t=>t.type==="income").reduce((sum,t)=>sum+t.amount,0),expense:rows.filter(t=>t.type==="expense").reduce((sum,t)=>sum+t.amount,0)};
}),[monthTx,monthEnd,currentYear,currentMonth]);
const chartMax=Math.max(0,...weeklyCashFlow.flatMap(w=>[w.income,w.expense]));
const expenseCategories=useMemo(()=>Array.from(new Set(monthTx.filter(t=>t.type==="expense").map(t=>t.category))).map(category=>({category,total:monthTx.filter(t=>t.type==="expense"&&t.category===category).reduce((sum,t)=>sum+t.amount,0)})).sort((a,b)=>b.total-a.total),[monthTx]);
const filtered=tx.filter(t=>{
 const matchesText=(t.description+" "+t.category).toLowerCase().includes(query.toLowerCase());
 const matchesDate=dateFilter==="this-month"?t.date>=monthStart&&t.date<=monthEnd:dateFilter==="last-month"?t.date>=lastMonthStart&&t.date<=lastMonthEnd:true;
 const matchesType=typeFilter==="all"||t.type===typeFilter;
 return matchesText&&matchesDate&&matchesType;
});
async function add(e:{preventDefault:()=>void}){e.preventDefault();const n=Number(amount);if(n<=0||!desc.trim()||!currentUser)return;const {data,error}=await supabase.from("transactions").insert({user_id:currentUser.id,transaction_type:kind,amount_minor:Math.round(n*100),currency:"NGN",description:desc.trim(),category:cat,occurred_on:date,source:"manual",dedupe_key:crypto.randomUUID()}).select("id,description,category,amount_minor,transaction_type,occurred_on").single();if(error){setNotice("Could not save transaction: "+error.message);return;}setTx(v=>[{id:data.id,description:data.description,category:data.category,amount:Number(data.amount_minor)/100,type:data.transaction_type,date:data.occurred_on},...v]);setModal(false);setAmount("");setDesc("");setNotice("Transaction saved.");}
const nav=[["Overview",HomeIcon],["Transactions",CreditCard],["Ask Budgie",Sparkles]] as const;
if(!authReady)return <div className="auth-main">Loading your workspace…</div>;
if(page==="Sign in"||page==="Create account")return <div className="auth"><section className="auth-side"><Brand/><div className="auth-copy"><small>PERSONAL FINANCE, MADE CLEAR</small><h1>Know where your<br/>money goes.</h1><p>Start with the transactions you enter. Get clear totals and answers without connecting a bank.</p></div><div className="ledger">{[25,40,32,53,47,70,62,82,74,96].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div><small>● &nbsp; BUILT AROUND YOUR RECORDS</small></section><section className="auth-main"><form className="auth-form" onSubmit={handleAuth}><small>{page==="Sign in"?"YOUR WORKSPACE":"START TRACKING"}</small><h2>{page==="Sign in"?"Welcome back":"Create your account"}</h2><p>{page==="Sign in"?"Sign in to see your transactions, reports, and insights.":"Track your first transaction without connecting a bank."}</p>{page==="Create account"&&<label>Name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required/></label>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></label><label>Password<div className="pass"><input type={visible?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" minLength={12} required/><button type="button" onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label><button className="primary full" disabled={authBusy}>{authBusy?"Please wait…":page==="Sign in"?"Sign in":"Create account"}</button>{notice&&<p className="auth-message" role="status">{notice}</p>}<div className="auth-switch">{page==="Sign in"?"New to The Budgeter?":"Already have an account?"} <button type="button" onClick={()=>setPage(page==="Sign in"?"Create account":"Sign in")}>{page==="Sign in"?"Create an account":"Sign in"}</button></div>{page==="Create account"&&<small className="hint">Use at least 12 characters. Check your email to verify your address.</small>}</form></section></div>;
return <div className="app">{mobile&&<button className="mobile-menu-backdrop" type="button" aria-label="Close navigation menu" onClick={()=>setMobile(false)}/>}<aside className={"sidebar "+(mobile?"open":"")}><div><Brand/><div className="nav"><small>WORKSPACE</small>{nav.map(([n,I])=><button key={n} className={page===n?"active":""} onClick={()=>{setPage(n);setMobile(false)}}><I size={18}/>{n}</button>)}<small className="capture">CAPTURE</small><button className={page==="SMS import"?"active":""} onClick={()=>{setPage("SMS import");setMobile(false)}}><MessageSquareText size={18}/>SMS import</button></div></div><div className="side-bottom"><div className="sync"><Cloud size={16}/>All changes synced</div><div className="account"><span>A</span><div className="account-details"><b>{currentUser?.email??"Personal workspace"}</b><small>Signed in</small></div><button className="signout" type="button" aria-label="Sign out" title="Sign out" onClick={async()=>{const {error}=await supabase.auth.signOut();if(error)setNotice(error.message);}}><LogOut size={16}/></button></div></div></aside><main className="main"><header className="top"><button className="menu" onClick={()=>setMobile(v=>!v)}><Menu size={20}/></button><div><b>{page}</b></div></header><div className="content">
{page==="Overview"&&<><div className="heading"><div><small>MONTHLY OVERVIEW</small><h1>Good morning.</h1><p>Here’s how your money moved this month.</p></div><button className="secondary" onClick={()=>{setDateFilter("this-month");setPage("Transactions");}}><CalendarDays size={16}/>This month <ChevronDown size={14}/></button></div><section className="metrics"><article className="metric dark"><div>NET CASH FLOW <span>=</span></div><strong>{cash(sums.income-sums.expense)}</strong><p>Income minus expenses</p><i/></article><article className="metric"><div>INCOME <span className="inc"><ArrowUpRight size={17}/></span></div><strong>{cash(sums.income)}</strong><p>Money in this month</p></article><article className="metric"><div>EXPENSES <span className="exp"><ArrowDownRight size={17}/></span></div><strong>{cash(sums.expense)}</strong><p>Money out this month</p></article></section><section className="overview"><article className="panel"><div className="panel-head"><div><h3>Cash flow</h3><p>Income and expenses by period</p></div><div className="legend"><span>🟠 Income</span><span>🟣 Expenses</span></div></div>{monthTx.length===0?<div className="empty-chart"><BarChart3 size={26}/><b>No cash flow this month yet</b><span>Add transactions dated this month to see your weekly income and spending.</span></div>:<div className="chart">{weeklyCashFlow.map((week)=><div key={week.label} title={week.label+" · Income "+cash(week.income)+" · Expenses "+cash(week.expense)}><span className="income-bar" style={{height:chartMax?Math.round(week.income/chartMax*145):0}}/><span className="expense-bar" style={{height:chartMax?Math.round(week.expense/chartMax*145):0}}/><small>{week.label}</small></div>)}</div>}</article><article className="panel"><div className="panel-head"><div><h3>Where it went</h3><p>Top expense categories</p></div><small className="chip">THIS MONTH</small></div>{expenseCategories.length===0?<div className="empty-spend">No expenses recorded this month.</div>:expenseCategories.map(item=><div className="cat-row" key={item.category}><i/>{item.category}<b>{cash(item.total)}</b></div>)}<button className="link" onClick={()=>setPage("Transactions")}>View transactions <ArrowRight size={15}/></button></article></section><section className="panel recent"><div className="panel-head"><div><h3>Recent transactions</h3><p>Latest entries across all sources</p></div><button className="link" onClick={()=>setPage("Transactions")}>View all <ArrowRight size={15}/></button></div><TxList rows={tx.slice(0,5)} onDelete={deleteTransaction}/></section></>}
{page==="Transactions"&&<><div className="heading"><div><small>YOUR RECORDS</small><h1>Transactions</h1><p>Every movement, in one clear timeline.</p></div><div className="transaction-actions"><button className="secondary" onClick={()=>setImportOpen(true)}><Upload size={16}/>Import history</button><button className="primary" onClick={openAddTransaction}><Plus size={16}/>Add transaction</button></div></div><section className="panel transactions"><div className="toolbar"><div><Search size={16}/><input placeholder="Search transactions" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="date-filter"><button className="secondary" type="button" aria-expanded={dateMenuOpen} onClick={()=>setDateMenuOpen(v=>!v)}><CalendarDays size={15}/>{dateFilter==="this-month"?"This month":dateFilter==="last-month"?"Last month":"Date range"}<ChevronDown size={14}/></button>{dateMenuOpen&&<div className="date-menu"><button type="button" onClick={()=>{setDateFilter("this-month");setDateMenuOpen(false);}}>This month</button><button type="button" onClick={()=>{setDateFilter("last-month");setDateMenuOpen(false);}}>Last month</button><button type="button" onClick={()=>{setDateFilter("all");setDateMenuOpen(false);}}>All time</button></div>}</div><select className="filter-select" aria-label="Filter transaction type" value={typeFilter} onChange={e=>setTypeFilter(e.target.value as "all"|"income"|"expense")}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option></select></div><TxList rows={filtered} onDelete={deleteTransaction}/></section></>}
{page==="Ask Budgie"&&<><div className="heading"><div><small>FINANCIAL INTELLIGENCE</small><h1>Ask Budgie</h1><p>Ask questions about the transactions you have recorded.</p></div></div><section className="ask-grid"><article className="panel ask-panel"><span className="ask-icon"><Sparkles size={20}/></span><h2>Your money, in context.</h2><p>Budgie can analyse your recorded income and spending, compare categories, and help you spot patterns. Answers are based on the records available in your account.</p><form onSubmit={askBudgie}><textarea value={insightPrompt} onChange={e=>setInsightPrompt(e.target.value)} placeholder="e.g. How much did I spend on transport last month?" required maxLength={1000}/><button className="primary" disabled={insightBusy||!insightPrompt.trim()}><Sparkles size={16}/>{insightBusy?"Thinking…":"Ask Budgie"}</button></form>{insightError&&<p className="auth-message" role="alert">{insightError}</p>}{insightAnswer&&<div className="answer"><b>Budgie</b><p>{insightAnswer}</p></div>}</article><article className="panel suggestions"><h3>Try asking</h3>{["How much did I spend last month?","What are my biggest expense categories?","Compare my income and spending this month.","What were my three most recent expenses?","Which category has cost me the most?"].map(q=><button key={q} onClick={()=>setInsightPrompt(q)}>{q}<ArrowRight size={15}/></button>)}</article></section></>}{page==="SMS import"&&<><div className="heading"><div><small>TRANSACTION CAPTURE</small><h1>SMS import</h1><p>Review details from bank alerts before adding them to your records.</p></div><button className="secondary" onClick={()=>document.getElementById("sms")?.focus()}><Plus size={16}/>Paste SMS alert</button></div><section className="ask-grid"><article className="panel sms-panel"><div className="panel-head"><div><h3>Paste bank alert</h3><p>Paste one or more transaction messages.</p></div><MessageSquareText/></div><textarea id="sms" value={sms} onChange={e=>setSms(e.target.value)} placeholder="Paste your bank SMS alert here..."/><div className="sms-actions"><small>Messages are reviewed before saving.</small><button className="primary" disabled={!sms.trim()} onClick={()=>setNotice("SMS extraction and review will be connected to the import pipeline.")}>Review messages <ArrowRight size={15}/></button></div></article><article className="panel guide"><h3>How it works</h3>{["Paste the alert|Copy the message from your bank.","Review the details|Check amount, date, merchant and category.","Add to your records|Confirm once everything looks right."].map((v,i)=><div key={v}><span>{i+1}</span><section><b>{v.split("|")[0]}</b><p>{v.split("|")[1]}</p></section></div>)}</article></section></>}
</div></main>{importOpen && <SpreadsheetImport supabase={supabase} onClose={()=>setImportOpen(false)} onImported={async result=>{const {data,error}=await supabase.from("transactions").select("id,description,category,amount_minor,transaction_type,occurred_on").order("occurred_on",{ascending:false}).order("created_at",{ascending:false});if(error){setNotice("Import completed, but the transaction list could not refresh.");}else{setTx((data??[]).map(row=>({id:row.id,description:row.description,category:row.category,amount:Number(row.amount_minor)/100,type:row.transaction_type,date:row.occurred_on})));setNotice(result.imported+" transactions imported"+(result.duplicates_skipped?" · "+result.duplicates_skipped+" duplicates skipped":"")+".");}setImportOpen(false);}}/>}{modal && (
  <div className="backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(false); }}>
    <form className="dialog" onSubmit={captureMode === "manual" ? add : interpretCapture}>
      <div className="dialog-head">
        <div><small>TRANSACTION CAPTURE</small><h2>Add a transaction</h2></div>
        <button type="button" onClick={() => setModal(false)}><X size={19}/></button>
      </div>
      <div className="capture-mode" role="group" aria-label="Choose transaction input method">
        <button type="button" className={captureMode === "manual" ? "chosen" : ""} onClick={() => chooseCaptureMode("manual")}>Manual</button>
        <button type="button" className={captureMode === "budgie" ? "chosen" : ""} onClick={() => chooseCaptureMode("budgie")}><Sparkles size={14}/>Budgie</button>
      </div>
      {captureMode === "manual" && (
        <section className="capture-fields">
          <div className="type-switch">
            <button type="button" className={kind === "expense" ? "chosen" : ""} onClick={() => setKind("expense")}>Expense</button>
            <button type="button" className={kind === "income" ? "chosen" : ""} onClick={() => setKind("income")}>Income</button>
          </div>
          <label>Amount<input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" required/></label>
          <label>Description<input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What was this for?" required/></label>
          <div className="form-row">
            <label>Category<select value={cat} onChange={e => setCat(e.target.value)}>{cats.map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
          </div>
          <footer>
            <button type="button" className="secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="primary"><Check size={16}/>Save transaction</button>
          </footer>
        </section>
      )}
      {captureMode === "budgie" && (
        <section className="budgie-fields">
          <p className="capture-help">Tell Budgie what happened. You can type naturally or use your device&apos;s keyboard dictation.</p>
          <textarea className="budgie-input" value={captureText} onChange={e => setCaptureText(e.target.value)} placeholder="e.g. fuel 30000 today, groceries 12500 yesterday..." required maxLength={2000}/>
          <button className="primary" disabled={aiBusy || !captureText.trim()}><Sparkles size={16}/>{aiBusy ? "Interpreting…" : "Interpret with Budgie"}</button>
          {aiError && <p className="auth-message" role="alert">{aiError}</p>}
          {aiQuestion && <div className="answer"><b>Budgie</b><p>{aiQuestion}</p></div>}
          {aiStatus === "drafts" && (
            <div className="answer draft-review">
              <b>Review before saving</b>
              <p>Check every field. Nothing is saved until you confirm.</p>
              {aiDrafts.map((draft, index) => (
                <div className="draft-card" key={index}>
                  <div className="form-row">
                    <label>Type<select value={draft.transaction_type || ""} onChange={e => setAiDrafts(v => v.map((d, i) => i === index ? {...d, transaction_type: e.target.value as AiDraft["transaction_type"]} : d))}><option value="">Choose type</option><option value="expense">Expense</option><option value="income">Income</option></select></label>
                    <label>Amount (NGN)<input value={draft.amount_major || ""} inputMode="decimal" onChange={e => setAiDrafts(v => v.map((d, i) => i === index ? {...d, amount_major: e.target.value} : d))} placeholder="e.g. 30000"/></label>
                  </div>
                  <label>Description<input value={draft.description || ""} onChange={e => setAiDrafts(v => v.map((d, i) => i === index ? {...d, description: e.target.value} : d))}/></label>
                  <div className="form-row">
                    <label>Category<input value={draft.category || ""} onChange={e => setAiDrafts(v => v.map((d, i) => i === index ? {...d, category: e.target.value} : d))} placeholder="Optional"/></label>
                    <label>Date<input type="date" value={draft.occurred_on || ""} onChange={e => setAiDrafts(v => v.map((d, i) => i === index ? {...d, occurred_on: e.target.value} : d))}/></label>
                  </div>
                </div>
              ))}
              <div className="draft-actions">
                <button type="button" className="secondary" onClick={() => { setAiDrafts([]); setAiStatus("idle"); }}>Discard drafts</button>
                <button type="button" className="primary" disabled={saveBusy || aiDrafts.length === 0 || aiDrafts.some(d => !d.transaction_type || !d.amount_major || !d.description?.trim() || !d.occurred_on)} onClick={async () => {
                  setSaveBusy(true);
                  setAiError("");
                  try {
                    const response = await fetch("/api/transactions/confirm", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({transactions:aiDrafts.map(d => ({...d,category:d.category || null,currency:"NGN"}))})});
                    const payload = await response.json();
                    if (!response.ok) throw new Error(payload.error || "Could not save transactions.");
                    const saved = (payload.transactions || []).map((row:{id:string;description:string;category:string;amount_minor:number;transaction_type:"income"|"expense";occurred_on:string}) => ({id:row.id,description:row.description,category:row.category,amount:Number(row.amount_minor)/100,type:row.transaction_type,date:row.occurred_on}));
                    setTx(v => [...saved, ...v]);
                    setAiDrafts([]);
                    setAiStatus("idle");
                    setCaptureText("");
                    setNotice(saved.length === 1 ? "Transaction saved." : saved.length + " transactions saved.");
                    setModal(false);
                  } catch (error) {
                    setAiError(error instanceof Error ? error.message : "Could not save transactions.");
                  } finally {
                    setSaveBusy(false);
                  }
                }}><Check size={16}/>Confirm and save {aiDrafts.length}</button>
              </div>
            </div>
          )}
        </section>
      )}
    </form>
  </div>
)}{notice&&<button className="toast" onClick={()=>setNotice("")}><Check size={16}/>{notice}<X size={14}/></button>}<nav className="mobile-nav">{[...nav,["SMS import",MessageSquareText] as const].map(([n,I])=><button key={n} className={page===n?"selected":""} onClick={()=>setPage(n)}><I size={18}/><small>{n}</small></button>)}</nav></div>
}
