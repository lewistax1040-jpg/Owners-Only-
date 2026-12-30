import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST() {
  try {
    const secret = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secret) return NextResponse.json({ error: "Stripe is not configured yet." }, { status: 503 });
    if (/\s/.test(secret)) return NextResponse.json({ error: "Stripe secret key contains invalid whitespace. Update STRIPE_SECRET_KEY in Vercel." }, { status: 503 });
    const stripe = new Stripe(secret);
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

    const { data: membership } = await supabase.from("memberships")
      .select("organization_id,role").eq("user_id", user.id).limit(1).maybeSingle();
    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return NextResponse.json({ error: "Only an organization owner or admin can manage billing." }, { status: 403 });
    }

    const { data: current } = await supabase.from("billing_subscriptions")
      .select("status").eq("organization_id", membership.organization_id).maybeSingle();
    if (current && ["active", "trialing", "past_due"].includes(current.status)) {
      return NextResponse.json({ error: "This organization already has a subscription. Use the billing portal to manage it." }, { status: 409 });
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://owners-only-rebuild.vercel.app").origin;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: user.email || undefined,
      client_reference_id: user.id,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: 2900,
          recurring: { interval: "month" },
          product_data: { name: "Owners Only — Monthly", description: "Owners Only business accounting and tax workspace" }
        }
      }],
      metadata: { organization_id: membership.organization_id, user_id: user.id },
      subscription_data: { metadata: { organization_id: membership.organization_id, user_id: user.id } },
      success_url: `${origin}/app/billing?success=1`,
      cancel_url: `${origin}/app/billing?canceled=1`
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error", error);
    return NextResponse.json({ error: "Unable to start checkout. Please try again." }, { status: 500 });
  }
}
