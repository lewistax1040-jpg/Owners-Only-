"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createJournalEntry(formData: FormData) {
  const memo = String(formData.get("memo") ?? "").trim();
  const date = String(formData.get("entry_date") ?? "");
  const reference = String(formData.get("reference") ?? "").trim();
  const debitAccount = String(formData.get("debit_account") ?? "");
  const creditAccount = String(formData.get("credit_account") ?? "");
  const amount = Number(formData.get("amount"));
  const detail = String(formData.get("line_description") ?? "").trim();
  if (!memo || memo.length > 240 || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !debitAccount || !creditAccount || debitAccount === creditAccount ||
      !Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
    redirect("/app/accounting?error=details");
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: membership } = await supabase.from("memberships")
    .select("organization_id").eq("user_id", user.id).limit(1).maybeSingle();
  if (!membership) redirect("/login?error=membership");

  const { data: accounts, error: accountError } = await supabase.from("chart_of_accounts")
    .select("id").eq("organization_id", membership.organization_id)
    .in("id", [debitAccount, creditAccount]).eq("is_active", true);
  if (accountError || accounts?.length !== 2) redirect("/app/accounting?error=accounts");

  const { data: entry, error: entryError } = await supabase.from("journal_entries")
    .insert({ organization_id: membership.organization_id, entry_date: date, memo,
      reference: reference || null, created_by: user.id, status: "draft" })
    .select("id").single();
  if (entryError || !entry) redirect("/app/accounting?error=save");

  const { error: linesError } = await supabase.from("journal_lines").insert([
    { organization_id: membership.organization_id, journal_entry_id: entry.id,
      account_id: debitAccount, description: detail || memo, debit: amount, credit: 0 },
    { organization_id: membership.organization_id, journal_entry_id: entry.id,
      account_id: creditAccount, description: detail || memo, debit: 0, credit: amount },
  ]);
  if (linesError) {
    await supabase.from("journal_entries").delete().eq("id", entry.id);
    redirect("/app/accounting?error=lines");
  }

  const { error: postError } = await supabase.from("journal_entries")
    .update({ status: "posted" }).eq("id", entry.id);
  if (postError) {
    await supabase.from("journal_entries").delete().eq("id", entry.id);
    redirect("/app/accounting?error=post");
  }
  revalidatePath("/app/accounting");
  revalidatePath("/app");
  redirect("/app/accounting?saved=1");
}
