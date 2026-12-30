"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export async function inviteClient(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email) || !displayName || displayName.length > 160) {
    redirect("/app/clients?error=details");
  }

  const sessionClient = await createClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await sessionClient
    .from("memberships")
    .select("organization_id,role")
    .eq("user_id", user.id)
    .in("role", ["owner", "admin"])
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/app?error=forbidden");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) redirect("/app/clients?error=serverconfig");

  const admin = createSupabaseClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  const { data: existing } = await admin
    .from("clients")
    .select("id")
    .eq("organization_id", membership.organization_id)
    .ilike("email", email)
    .limit(1)
    .maybeSingle();

  if (existing) redirect("/app/clients?error=exists");

  const { data: clientRecord, error: insertError } = await admin
    .from("clients")
    .insert({
      organization_id: membership.organization_id,
      display_name: displayName,
      email,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError || !clientRecord) redirect("/app/clients?error=save");

  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://owners-only-rebuild.vercel.app";
  const redirectTo = new URL("/auth/callback?next=/app/client", origin).toString();
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { display_name: displayName, account_type: "client" },
    redirectTo,
  });

  if (inviteError || !invited.user) {
    await admin.from("clients").delete().eq("id", clientRecord.id);
    redirect("/app/clients?error=invite");
  }

  const { error: linkError } = await admin
    .from("clients")
    .update({ auth_user_id: invited.user.id })
    .eq("id", clientRecord.id);

  if (linkError) redirect("/app/clients?error=link");

  revalidatePath("/app/clients");
  redirect("/app/clients?sent=1");
}
