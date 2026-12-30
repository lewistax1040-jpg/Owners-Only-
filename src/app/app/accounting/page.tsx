import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createJournalEntry } from "./actions";

type Account = { id: string; account_code: string; account_name: string; account_type: string; normal_balance: string };
const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const errors: Record<string,string> = {
 details: "Complete each field and enter a positive amount with no more than two decimal places.",
 accounts: "Choose two active accounts from this organization's chart of accounts.",
 save: "The journal entry could not be saved.",
 lines: "The journal lines could not be saved. The draft was rolled back.",
 post: "The entry could not be posted. The draft was rolled back.",
};

export default async function AccountingPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
 const params = await searchParams;
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/login");
 const { data: membership } = await supabase.from("memberships")
   .select("organization_id,role,organizations(name)").eq("user_id",user.id).limit(1).maybeSingle();
 if (!membership) redirect("/login?error=membership");

 const [{ data: accounts }, { data: entries }, { data: invoices }, { data: transactions }] = await Promise.all([
  supabase.from("chart_of_accounts").select("id,account_code,account_name,account_type,normal_balance")
   .eq("organization_id",membership.organization_id).eq("is_active",true).order("account_code"),
  supabase.from("journal_entries").select("id,entry_number,entry_date,memo,reference,status")
   .eq("organization_id",membership.organization_id).order("entry_date",{ascending:false}).limit(30),
  supabase.from("invoices").select("id,total,status").eq("organization_id",membership.organization_id)
   .in("status",["sent","overdue"]),
  supabase.from("transactions").select("id,entry_type,amount,transaction_date,category,description")
   .eq("organization_id",membership.organization_id).order("transaction_date",{ascending:false}).limit(12),
 ]);
 const accountList = (accounts || []) as Account[];
 const entryIds = (entries || []).filter(e=>e.status==="posted").map(e=>e.id);
 const { data: lines } = entryIds.length ? await supabase.from("journal_lines")
  .select("account_id,debit,credit,journal_entry_id").eq("organization_id",membership.organization_id)
  .in("journal_entry_id",entryIds) : { data: [] as {account_id:string;debit:number;credit:number;journal_entry_id:string}[] };
 const totals = new Map<string,{debit:number;credit:number}>();
 for (const line of lines || []) {
  const current=totals.get(line.account_id)||{debit:0,credit:0};
  current.debit += Number(line.debit); current.credit += Number(line.credit); totals.set(line.account_id,current);
 }
 const trial = accountList.map(a=>{const t=totals.get(a.id)||{debit:0,credit:0};const net=t.debit-t.credit;
  return {...a,debitBalance:net>0?net:0,creditBalance:net<0?-net:0};});
 const debitTotal=trial.reduce((s,a)=>s+a.debitBalance,0);
 const creditTotal=trial.reduce((s,a)=>s+a.creditBalance,0);
 const ar=(invoices||[]).reduce((s,i)=>s+Number(i.total||0),0);
 const income=trial.filter(a=>a.account_type==="revenue").reduce((s,a)=>s+a.creditBalance-a.debitBalance,0);
 const expenses=trial.filter(a=>a.account_type==="expense").reduce((s,a)=>s+a.debitBalance-a.creditBalance,0);
 const netIncome=income-expenses;
 const assets=trial.filter(a=>a.account_type==="asset").reduce((s,a)=>s+a.debitBalance-a.creditBalance,0);
 const liabilities=trial.filter(a=>a.account_type==="liability").reduce((s,a)=>s+a.creditBalance-a.debitBalance,0);
 const equity=trial.filter(a=>a.account_type==="equity").reduce((s,a)=>s+a.creditBalance-a.debitBalance,0);
 const totalEquity=equity+netIncome;
 const byType=["asset","liability","equity","revenue","expense"];
 return <main className="shell">
  <header className="top"><Link className="brand" href="/app">OWNERS <span>ONLY</span></Link><span className="pill">Accounting</span></header>
  <section className="workspace">
   <div className="eyebrow">General ledger · {(membership.organizations as {name?:string}|null)?.name || "Organization"}</div>
   <h1>Accounting center</h1>
   <p className="muted">Double-entry bookkeeping, account balances, and financial control in one workspace.</p>
   {params.saved==="1" && <div className="notice">Journal entry posted. Debits and credits balance.</div>}
   {params.error && <div className="notice">{errors[params.error]||"The request could not be completed."}</div>}
   <div className="cards">
    <article className="card"><div className="eyebrow">Accounts receivable</div><h2>{money(ar)}</h2><p className="muted">Open customer invoices</p></article>
    <article className="card"><div className="eyebrow">Income recorded</div><h2>{money(income)}</h2><p className="muted">From posted journal entries</p></article>
    <article className="card"><div className="eyebrow">Expenses recorded</div><h2>{money(expenses)}</h2><p className="muted">From posted journal entries</p></article>
    <article className="card"><div className="eyebrow">Trial balance</div><h2>{money(debitTotal)}</h2><p className="muted">{Math.abs(debitTotal-creditTotal)<0.005?"Debits equal credits": "Difference: "+money(Math.abs(debitTotal-creditTotal))}</p></article>
   </div>
   <article className="panel">
    <h2>Record journal entry</h2>
    <p className="muted">Each entry posts one debit and one credit. Posted entries are included in the trial balance.</p>
    <form action={createJournalEntry}>
     <div className="field"><label htmlFor="memo">Entry memo</label><input id="memo" name="memo" maxLength={240} required placeholder="Example: Record monthly rent" /></div>
     <div className="cards">
      <div className="field"><label htmlFor="entry_date">Entry date</label><input id="entry_date" name="entry_date" type="date" defaultValue={new Date().toISOString().slice(0,10)} required /></div>
      <div className="field"><label htmlFor="reference">Reference (optional)</label><input id="reference" name="reference" maxLength={100} placeholder="Check or document number" /></div>
      <div className="field"><label htmlFor="debit_account">Debit account</label><select id="debit_account" name="debit_account" required defaultValue=""><option value="" disabled>Select account</option>{accountList.map(a=><option key={a.id} value={a.id}>{a.account_code} · {a.account_name}</option>)}</select></div>
      <div className="field"><label htmlFor="credit_account">Credit account</label><select id="credit_account" name="credit_account" required defaultValue=""><option value="" disabled>Select account</option>{accountList.map(a=><option key={a.id} value={a.id}>{a.account_code} · {a.account_name}</option>)}</select></div>
      <div className="field"><label htmlFor="amount">Amount (USD)</label><input id="amount" name="amount" type="number" min="0.01" step="0.01" required /></div>
      <div className="field"><label htmlFor="line_description">Line description</label><input id="line_description" name="line_description" maxLength={240} placeholder="Optional detail" /></div>
     </div>
     <button className="button" type="submit">Post balanced journal entry</button>
    </form>
   </article>
   <h2>Chart of accounts</h2>
   <article className="panel">
    {byType.map(type=><section key={type} className="account-group"><h3>{type[0].toUpperCase()+type.slice(1)}</h3><div className="table-wrap"><table><thead><tr><th>Code</th><th>Account</th><th>Normal balance</th><th>Balance</th></tr></thead><tbody>
     {trial.filter(a=>a.account_type===type).map(a=><tr key={a.id}><td>{a.account_code}</td><td>{a.account_name}</td><td>{a.normal_balance}</td><td>{money(a.debitBalance+a.creditBalance)}</td></tr>)}
    </tbody></table></div></section>)}
   </article>
   <h2>Financial statements</h2>
   <div className="cards">
    <article className="panel"><h2>Income statement</h2><div className="statement-row"><span>Total revenue</span><b>{money(income)}</b></div><div className="statement-row"><span>Total expenses</span><b>{money(expenses)}</b></div><div className="statement-row total"><span>Net income</span><b>{money(netIncome)}</b></div></article>
    <article className="panel"><h2>Balance sheet</h2><div className="statement-row"><span>Assets</span><b>{money(assets)}</b></div><div className="statement-row"><span>Liabilities</span><b>{money(liabilities)}</b></div><div className="statement-row"><span>Equity incl. current net income</span><b>{money(totalEquity)}</b></div><div className="statement-row total"><span>Liabilities + equity</span><b>{money(liabilities+totalEquity)}</b></div><p className="muted">Balance check: {Math.abs(assets-liabilities-totalEquity)<0.01?"In balance":"Out of balance by "+money(Math.abs(assets-liabilities-totalEquity))}</p></article>
   </div>
   <h2>Trial balance</h2>
   <article className="panel"><div className="table-wrap"><table><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>
    {trial.filter(a=>a.debitBalance||a.creditBalance).map(a=><tr key={a.id}><td>{a.account_code} · {a.account_name}</td><td>{a.debitBalance?money(a.debitBalance):"—"}</td><td>{a.creditBalance?money(a.creditBalance):"—"}</td></tr>)}
    <tr><th>Total</th><th>{money(debitTotal)}</th><th>{money(creditTotal)}</th></tr>
   </tbody></table></div></article>
   <h2>Recent journal entries</h2>
   <article className="panel"><div className="table-wrap"><table><thead><tr><th>Date</th><th>Entry</th><th>Memo</th><th>Status</th></tr></thead><tbody>
    {(entries||[]).map(e=><tr key={e.id}><td>{e.entry_date}</td><td>JE-{e.entry_number}</td><td>{e.memo}</td><td>{e.status}</td></tr>)}
    {!(entries||[]).length&&<tr><td colSpan={4}>No journal entries yet.</td></tr>}
   </tbody></table></div></article>
   <h2>Recent cash transactions</h2>
   <article className="panel"><div className="table-wrap"><table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead><tbody>
    {(transactions||[]).map(t=><tr key={t.id}><td>{t.transaction_date}</td><td>{t.entry_type}</td><td>{t.category}</td><td>{t.description||"—"}</td><td>{money(Number(t.amount))}</td></tr>)}
    {!(transactions||[]).length&&<tr><td colSpan={5}>No cash transactions recorded yet.</td></tr>}
   </tbody></table></div></article>
   <p className="muted">Controls: posted journal entries require balanced debits and credits. This first release does not yet reconcile bank statements or manage vendor bills/payments.</p>
   <p><Link href="/app">Back to dashboard</Link></p>
  </section>
 </main>;
}
