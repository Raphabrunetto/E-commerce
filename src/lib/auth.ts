import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getSessionWithProfile() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, profile: null };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, display_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  return { user, profile };
}
