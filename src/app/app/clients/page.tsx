import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { inviteClient } from "./actions";

const messages: Record<string, string> = {
  details: "Enter a valid email address and client name.",
  serverconfig: "Invitations are not configured yet. Add SUPABASE_SECRET_KEY to the Vercel production environment.",
  exists: "A client with that email already exists in this organization.",
  save: "The client record could not be created. No invitation was sent.",
  invite: "Supabase could not send the invitation. The pending client record was removed.",
  link: "The invitation was created, but the client account could not be linked. Contact an administrator before sending another invite.",
  forbidden: "Only organization owners and administrators can invite clients.",
};

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase.from("memberships")
    .select("organization_id,role").eq("user_id", user.id)
    .in("role", ["owner", "admin"]).limit(1).maybeSingle();
  if (!membership) redirect("/app?error=forbidden");

  const { data: clients } = await supabase.from("clients")
    .select("id,display_name,email,status,auth_user_id,created_at")
    .eq("organization_id", membership.organization_id)
    .order("created_at", { ascending: false });

  return <main className="shell">
    <header className="top"><Link className="brand" href="/app">OWNERS <span>ONLY</span></Link><span className="pill">{membership.role}</span></header>
    <section className="workspace">
      <div className="eyebrow">Client access management</div>
      <h1>Invite a client</h1>
      <p className="muted">Send a secure account invitation. Clients can view only records linked to their own client profile.</p>
      {params.sent === "1" && <div className="notice">Invitation email sent. The client must open it and complete account setup.</div>}
      {params.error && <div className="notice">{messages[params.error] || "The request could not be completed."}</div>}
      <article className="panel">
        <form action={inviteClient}>
          <div className="field"><label htmlFor="display_name">Client name</label><input id="display_name" name="display_name" type="text" maxLength={160} required /></div>
          <div className="field"><label htmlFor="email">Client email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label>Access level</label><p className="muted">Client — own tax records and linked documents only.</p></div>
          <button className="button" type="submit">Send client invitation</button>
        </form>
      </article>
      <h2>Clients</h2>
      <div className="cards">{(clients || []).map((client) => <article className="card" key={client.id}>
        <h3>{client.display_name}</h3><p className="muted">{client.email || "No email on file"}</p>
        <span className="pill">{client.auth_user_id ? "Account linked" : "Not yet linked"}</span>
      </article>)}</div>
      <p><Link href="/app">Back to workspace</Link></p>
    </section>
  </main>;
}
