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
    const { data: billing } = await supabase.from("billing_subscriptions")
      .select("stripe_customer_id").eq("organization_id", membership.organization_id).maybeSingle();
    if (!billing?.stripe_customer_id) return NextResponse.json({ error: "No Stripe customer is linked to this organization yet." }, { status: 404 });
    const origin = process.env.NEXT_PUBLIC_APP_URL || "https://owners-only-rebuild.vercel.app";
    const session = await stripe.billingPortal.sessions.create({
      customer: billing.stripe_customer_id,
      return_url: `${origin}/app/billing`
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe portal error", error);
    return NextResponse.json({ error: "Unable to open billing management." }, { status: 500 });
  }
}
