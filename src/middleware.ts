import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStaffRole, obterRoleUsuario } from "@/lib/auth-role";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isStaffRoute =
    pathname.startsWith("/recepcao") || pathname.startsWith("/relatorios");
  const isLeitorRoute = pathname.startsWith("/leitor");
  const isAuthPage = pathname === "/login" || pathname === "/cadastro";

  if ((isStaffRoute || isLeitorRoute) && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (isStaffRoute || isAuthPage)) {
    const role = await obterRoleUsuario(supabase, user);

    // Leitor não pode acessar rotas administrativas da recepção ou secretaria
    if (isStaffRoute && !isStaffRole(role)) {
      const leitorUrl = request.nextUrl.clone();
      leitorUrl.pathname = "/leitor";
      return NextResponse.redirect(leitorUrl);
    }

    // Usuário já autenticado que tenta acessar /login ou /cadastro vai para sua área
    if (isAuthPage) {
      const destinoUrl = request.nextUrl.clone();
      destinoUrl.pathname = isStaffRole(role) ? "/recepcao" : "/leitor";
      return NextResponse.redirect(destinoUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/recepcao/:path*", "/relatorios/:path*", "/leitor/:path*", "/login", "/cadastro"],
};
