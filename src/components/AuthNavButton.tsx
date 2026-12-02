"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AuthNavButton() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setCarregando(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    router.push("/");
    router.refresh();
  }

  if (carregando) {
    return <div className="w-16 h-8" aria-hidden="true" />;
  }

  if (userEmail) {
    return (
      <div className="flex items-center gap-3 pl-3 border-l border-stone-200">
        <span
          className="hidden md:inline text-xs text-stone-500 max-w-[170px] truncate"
          title={userEmail}
        >
          {userEmail}
        </span>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-stone-300 text-stone-700 hover:bg-stone-100 hover:text-stone-950 transition text-xs font-medium"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sair</span>
        </button>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="inline-flex items-center px-3 py-1.5 rounded border border-stone-300 text-stone-800 hover:bg-stone-100 hover:border-stone-400 transition text-xs font-medium"
    >
      Acesso restrito
    </Link>
  );
}
