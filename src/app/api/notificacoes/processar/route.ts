import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { identificarAvisosElegiveis } from "@/lib/notificacoes";
import { Emprestimo } from "@/types/database";

async function processarNotificacoes(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    let supabase;

    if (isCronAuthorized && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      supabase = createSupabaseAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL || "",
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );
    } else {
      supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json(
          { error: "Autenticação obrigatória para processar notificações." },
          { status: 401 }
        );
      }
    }

    const { data: emprestimosData, error: empErr } = await supabase
      .from("emprestimos")
      .select(
        "*, leitor:leitores(id, nome, matricula, telefone), obra:obras(id, titulo, autor, classificacao_etaria)"
      )
      .eq("status", "aberto");

    if (empErr) {
      return NextResponse.json({ error: empErr.message }, { status: 500 });
    }

    const emprestimosAbertos = (emprestimosData as unknown as Emprestimo[]) ?? [];
    const avisosElegiveis = identificarAvisosElegiveis(emprestimosAbertos);

    if (avisosElegiveis.length === 0) {
      return NextResponse.json({
        elegiveis: 0,
        enviados: 0,
        jaNotificados: 0,
        mensagem: "Nenhum empréstimo pendente de lembrete ou aviso de atraso hoje.",
      });
    }

    const { data: existentes, error: notifErr } = await supabase
      .from("notificacoes")
      .select("emprestimo_id, tipo");

    if (notifErr) {
      return NextResponse.json(
        {
          error:
            "Tabela de notificações não encontrada ou inacessível. Execute supabase/migrations/002_notificacoes.sql no SQL Editor do Supabase.",
          detalhe: notifErr.message,
        },
        { status: 500 }
      );
    }

    const chaveExistente = new Set(
      (existentes ?? []).map((n: { emprestimo_id: string; tipo: string }) => `${n.emprestimo_id}:${n.tipo}`)
    );

    const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;
    let enviados = 0;
    let jaNotificados = 0;

    for (const aviso of avisosElegiveis) {
      const chave = `${aviso.emprestimo.id}:${aviso.tipo}`;
      if (chaveExistente.has(chave)) {
        jaNotificados++;
        continue;
      }

      let status: "enviada" | "pendente" | "falha" = "enviada";
      let canal: "whatsapp" | "sms" | "webhook" = "whatsapp";

      if (webhookUrl) {
        canal = "webhook";
        try {
          const resp = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tipo: aviso.tipo,
              telefone: aviso.telefone,
              mensagem: aviso.mensagem,
              emprestimo_id: aviso.emprestimo.id,
              leitor_id: aviso.emprestimo.leitor_id,
            }),
          });
          status = resp.ok ? "enviada" : "falha";
        } catch {
          status = "falha";
        }
      }

      const { error: insertErr } = await supabase.from("notificacoes").insert({
        emprestimo_id: aviso.emprestimo.id,
        leitor_id: aviso.emprestimo.leitor_id,
        tipo: aviso.tipo,
        telefone_destino: aviso.telefone,
        mensagem: aviso.mensagem,
        canal,
        status,
        enviada_em: status === "enviada" ? new Date().toISOString() : null,
      });

      if (!insertErr && status === "enviada") {
        enviados++;
      }
    }

    return NextResponse.json({
      elegiveis: avisosElegiveis.length,
      enviados,
      jaNotificados,
      mensagem:
        enviados > 0
          ? `${enviados} aviso(s) processado(s) e registrado(s) com sucesso.`
          : "Todos os avisos elegíveis de hoje já haviam sido registrados.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro interno ao processar notificações.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return processarNotificacoes(request);
}

export async function GET(request: NextRequest) {
  return processarNotificacoes(request);
}
