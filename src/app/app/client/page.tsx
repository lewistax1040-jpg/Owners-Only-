import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ClientPortal() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: client } = await supabase.from("clients")
    .select("id,organization_id,display_name,email")
    .eq("auth_user_id", user.id).limit(1).maybeSingle();

  if (!client) redirect("/login?error=clientaccess");

  const [{ data: invoices }, { data: returns }, { data: transactions }] = await Promise.all([
    supabase.from("invoices").select("id,invoice_number,status,issue_date,due_date,total,currency")
      .eq("client_id", client.id).eq("organization_id", client.organization_id).order("issue_date", { ascending: false }),
    supabase.from("s_corp_returns").select("id,tax_year,legal_name,status,updated_at")
      .eq("client_id", client.id).eq("organization_id", client.organization_id).order("tax_year", { ascending: false }),
    supabase.from("transactions").select("id,entry_type,amount,currency,category,description,transaction_date")
      .eq("client_id", client.id).eq("organization_id", client.organization_id).order("transaction_date", { ascending: false }).limit(25),
  ]);

  return <main className="shell">
    <header className="top"><Link className="brand" href="/">OWNERS <span>ONLY</span></Link><span className="pill">Client portal</span></header>
    <section className="workspace">
      <div className="eyebrow">Private client workspace</div>
      <h1>Welcome, {client.display_name}</h1>
      <p className="muted">This portal displays records associated with your client account.</p>
      <div className="cards">
        <article className="card"><h3>Invoices</h3>{(invoices || []).length ? invoices!.map((item) => <p key={item.id}>{item.invoice_number} · {item.status} · {item.currency} {Number(item.total).toFixed(2)}</p>) : <p className="muted">No invoices available.</p>}</article>
        <article className="card"><h3>Tax returns</h3>{(returns || []).length ? returns!.map((item) => <p key={item.id}>{item.tax_year} · {item.legal_name} · {item.status}</p>) : <p className="muted">No tax returns available.</p>}</article>
        <article className="card"><h3>Recent activity</h3>{(transactions || []).length ? transactions!.map((item) => <p key={item.id}>{item.transaction_date} · {item.category} · {item.currency} {Number(item.amount).toFixed(2)}</p>) : <p className="muted">No activity available.</p>}</article>
      </div>
      <p className="muted">For questions about your documents, contact your tax or accounting professional.</p>
    </section>
  </main>;
}
