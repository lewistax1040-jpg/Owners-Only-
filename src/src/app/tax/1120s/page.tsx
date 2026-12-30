import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Workspace from "./workspace";

export default async function Tax1120S({ searchParams }: { searchParams: Promise<{ id?: string; new?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership, error } = await supabase
    .from("memberships")
    .select("organization_id,role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (error || !membership) redirect("/login?error=membership");

  const [{ data: organization }, { data: returns }] = await Promise.all([
    supabase.from("organizations").select("name").eq("id", membership.organization_id).maybeSingle(),
    supabase.from("s_corp_returns")
      .select("id,tax_year,legal_name,ein,status,data,calculated,updated_at")
      .eq("organization_id", membership.organization_id)
      .order("updated_at", { ascending: false })
      .limit(30)
  ]);

  const params = await searchParams;
  const selected = params?.new === "1" ? null : params?.id ? (returns || []).find((item: any) => item.id === params.id) || null : (returns || [])[0] || null;

  return <Workspace
    organizationId={membership.organization_id}
    organizationName={organization?.name || "Owners Only"}
    role={membership.role}
    savedReturns={returns || []}
    initialReturn={selected}
  />;
}
