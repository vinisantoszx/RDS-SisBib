import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { RoleUsuario } from "@/types/database";

export function isStaffRole(role: RoleUsuario | null | undefined): boolean {
  return role === "bibliotecario" || role === "gestor";
}

/**
 * Obtém o papel do usuário na tabela public.perfis, com fallback seguro para user_metadata.
 */
export async function obterRoleUsuario(
  supabase: SupabaseClient,
  user: User | null
): Promise<RoleUsuario | null> {
  if (!user) return null;

  const { data, error } = await supabase
    .from("perfis")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!error && data?.role) {
    return data.role as RoleUsuario;
  }

  const metaRole = user.user_metadata?.role;
  if (metaRole === "leitor" || metaRole === "bibliotecario" || metaRole === "gestor") {
    return metaRole;
  }

  // Retrocompatibilidade: contas criadas manualmente no painel antes da tabela perfis
  return "bibliotecario";
}
