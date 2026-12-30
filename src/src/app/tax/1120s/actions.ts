"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function save1120S(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership, error: membershipError } = await supabase
    .from("memberships")
    .select("organization_id,role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (membershipError || !membership) redirect("/login?error=membership");
  if (!["owner", "admin", "employee"].includes(membership.role)) {
    throw new Error("Your account does not have permission to prepare S corporation returns.");
  }

  const raw = String(formData.get("payload") || "");
  if (!raw || raw.length > 300000) throw new Error("Return data is missing or too large.");
  let payload: any;
  try { payload = JSON.parse(raw); } catch { throw new Error("Return data could not be read. Please review the form and try again."); }

  const header = payload?.header || {};
  const legalName = String(header.legal_name || "").trim();
  const taxYear = Number(header.tax_year);
  if (legalName.length < 2 || legalName.length > 200) throw new Error("Enter the corporation's legal name.");
  if (!Number.isInteger(taxYear) || taxYear < 2000 || taxYear > 2100) throw new Error("Enter a valid tax year.");

  const requestedStatus = String(formData.get("status") || "draft");
  const allowedStatuses = ["draft", "in_review", "ready_for_review"];
  if (!allowedStatuses.includes(requestedStatus)) throw new Error("That workflow status is not available.");

  const data = {
    header: payload.header || {},
    income: payload.income || {},
    deductions: payload.deductions || {},
    tax: payload.tax || {},
    scheduleB: payload.scheduleB || {},
    scheduleK: payload.scheduleK || {},
    scheduleL: payload.scheduleL || {},
    scheduleM1: payload.scheduleM1 || {},
    preparer: payload.preparer || {},
    officer: payload.officer || {}
  };
  const calculated = payload.calculated || {};
  const row = {
    organization_id: membership.organization_id,
    tax_year: taxYear,
    legal_name: legalName,
    ein: String(header.ein || "").trim() || null,
    status: requestedStatus,
    data,
    calculated,
    updated_at: new Date().toISOString()
  };

  const returnId = String(formData.get("return_id") || "").trim();
  let savedId = "";
  if (returnId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(returnId)) {
      throw new Error("Invalid return identifier.");
    }
    const { data: updated, error } = await supabase
      .from("s_corp_returns")
      .update(row)
      .eq("id", returnId)
      .eq("organization_id", membership.organization_id)
      .select("id")
      .maybeSingle();
    if (error || !updated) throw new Error("Return could not be updated. Refresh the workspace and try again.");
    savedId = updated.id;
  } else {
    const { data: inserted, error } = await supabase
      .from("s_corp_returns")
      .insert({ ...row, created_by: user.id })
      .select("id")
      .single();
    if (error || !inserted) throw new Error("Return could not be saved. Check your access and try again.");
    savedId = inserted.id;
  }

  revalidatePath("/tax/1120s");
  redirect("/tax/1120s?id=" + savedId);
}
