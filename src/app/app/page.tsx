import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase.from("memberships")
    .select("organization_id,role,organizations(name)")
    .eq("user_id", user.id).limit(1).maybeSingle();

  if (!membership) {
    const { data: client } = await supabase.from("clients")
      .select("id").eq("auth_user_id", user.id).limit(1).maybeSingle();
    if (client) redirect("/app/client");
    redirect("/login?error=membership");
  }

  return <main className="shell">
    <header className="top"><a className="brand" href="/app">OWNERS <span>ONLY</span></a><span className="pill">{membership.role}</span></header>
    <section className="workspace">
      <div className="eyebrow">Business workspace</div>
      <h1>{(membership.organizations as { name?: string } | null)?.name || "Owners Only"}</h1>
      <p className="muted">Your organization workspace is active. Choose a work area to continue.</p>
      <p><Link href="/app/billing">Manage subscription · $29/month</Link></p>
      <div className="cards">
        <article className="card"><h3>S corporation tax</h3><p className="muted">Prepare a 2026 Form 1120-S test return and supporting workpapers.</p><Link href="/tax/1120s">Open Form 1120-S</Link></article>
        <article className="card"><h3>Accounting</h3><p className="muted">Manage the chart of accounts, post balanced journal entries, and review your trial balance and cash activity.</p><Link href="/app/accounting">Open accounting center</Link></article>
        <article className="card"><h3>Clients</h3><p className="muted">Invite clients and manage their secure portal access.</p><Link href="/app/clients">Manage clients</Link></article>
      </div>
    </section>
  </main>;
}
