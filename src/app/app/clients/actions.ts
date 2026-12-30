"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function inviteClient(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email) || !displayName || displayName.length > 160) {
    redirect("/app/clients?error=details");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.functions.invoke("invite-client", {
    body: { email, display_name: displayName },
  });

  if (error || !data?.success) {
    const reason = data?.error || "invite";
    const known: Record<string, string> = {
      forbidden: "forbidden",
      client_exists: "exists",
      server_configuration: "serverconfig",
      client_save_failed: "save",
      invite_failed: "invite",
      account_link_failed: "link",
    };
    redirect(`/app/clients?error=${known[reason] || "invite"}`);
  }

  revalidatePath("/app/clients");
  redirect("/app/clients?sent=1");
}
