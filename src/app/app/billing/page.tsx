import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CheckoutButton from "./checkout-button";
import PortalButton from "./portal-button";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ success?: string; canceled?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: membership } = await supabase.from("memberships")
    .select("organization_id,role").eq("user_id", user.id).limit(1).maybeSingle();
  if (!membership) redirect("/login?error=membership");
  const { data: billing } = await supabase.from("billing_subscriptions")
    .select("status,current_period_end,cancel_at_period_end").eq("organization_id", membership.organization_id).maybeSingle();
  const canManage = ["owner", "admin"].includes(membership.role);
  const active = billing && ["active", "trialing"].includes(billing.status);

  return <main className="shell">
    <header className="top"><Link className="brand" href="/app">OWNERS <span>ONLY</span></Link><span className="pill">Billing</span></header>
    <section className="workspace">
      <div className="eyebrow">Owners Only subscription</div>
      <h1>Billing & plan</h1>
      {params.success === "1" && <div className="notice">Checkout completed. Your subscription status will update after Stripe confirms the payment.</div>}
      {params.canceled === "1" && <div className="notice">Checkout was canceled. No subscription was started.</div>}
      <article className="panel">
        <div className="eyebrow">Monthly plan</div><h2>$29 / month</h2>
        <p className="muted">Access to the Owners Only business accounting and tax workspace. Subscription activation is confirmed by Stripe webhook events.</p>
        {billing && <p><strong>Current status:</strong> {billing.status}{billing.cancel_at_period_end ? " · Cancels at period end" : ""}</p>}
        {billing?.current_period_end && <p className="muted">Current period ends {new Date(billing.current_period_end).toLocaleDateString("en-US")}.</p>}
        {canManage && billing && <PortalButton />}
        {canManage && !billing && <CheckoutButton />}
        {!canManage && <p className="muted">Ask your organization owner or admin to manage the subscription.</p>}
        {active && <p className="notice">Your organization has an active subscription.</p>}
      </article>
      <p className="muted">Payments are processed securely by Stripe. Owners Only does not store card numbers.</p>
      <p><Link href="/app">Back to dashboard</Link></p>
    </section>
  </main>;
}
