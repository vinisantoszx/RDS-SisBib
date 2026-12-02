import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const OBRAS_SEED = [
  { titulo: "O Quinze", autor: "Rachel de Queiroz", categoria: "Literatura Cearense", codigo_barras: "9788503011051", classificacao_etaria: 12, quantidade_total: 5, quantidade_disponivel: 5 },
  { titulo: "Iracema", autor: "José de Alencar", categoria: "Literatura Cearense", codigo_barras: "9788508152940", classificacao_etaria: null, quantidade_total: 6, quantidade_disponivel: 6 },
  { titulo: "Cante Lá Que Eu Canto Cá", autor: "Patativa do Assaré", categoria: "Poesia", codigo_barras: "9788532604521", classificacao_etaria: null, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "A Fome", autor: "Rodolfo Teófilo", categoria: "Literatura Cearense", codigo_barras: "9788575294819", classificacao_etaria: 14, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "A Cabeça do Santo", autor: "Socorro Acioli", categoria: "Literatura Cearense", codigo_barras: "9788535923827", classificacao_etaria: 12, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "O Cabeleira", autor: "Franklin Távora", categoria: "Literatura Cearense", codigo_barras: "9788572326124", classificacao_etaria: 12, quantidade_total: 2, quantidade_disponivel: 2 },
  { titulo: "Memorial de Maria Moura", autor: "Rachel de Queiroz", categoria: "Literatura Cearense", codigo_barras: "9788503004626", classificacao_etaria: 14, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "Dom Casmurro", autor: "Machado de Assis", categoria: "Literatura Brasileira", codigo_barras: "9788525406262", classificacao_etaria: 12, quantidade_total: 5, quantidade_disponivel: 5 },
  { titulo: "Memórias Póstumas de Brás Cubas", autor: "Machado de Assis", categoria: "Literatura Brasileira", codigo_barras: "9788535911114", classificacao_etaria: 14, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "Vidas Secas", autor: "Graciliano Ramos", categoria: "Literatura Brasileira", codigo_barras: "9788501012074", classificacao_etaria: 12, quantidade_total: 6, quantidade_disponivel: 6 },
  { titulo: "Capitães da Areia", autor: "Jorge Amado", categoria: "Literatura Brasileira", codigo_barras: "9788535911695", classificacao_etaria: 14, quantidade_total: 4, quantidade_disponivel: 0 },
  { titulo: "Auto da Compadecida", autor: "Ariano Suassuna", categoria: "Teatro", codigo_barras: "9788520938393", classificacao_etaria: null, quantidade_total: 5, quantidade_disponivel: 5 },
  { titulo: "A Hora da Estrela", autor: "Clarice Lispector", categoria: "Literatura Brasileira", codigo_barras: "9788532531582", classificacao_etaria: 12, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "Quarto de Despejo: Diário de uma Favelada", autor: "Carolina Maria de Jesus", categoria: "Biografia e Memórias", codigo_barras: "9788508171279", classificacao_etaria: 12, quantidade_total: 5, quantidade_disponivel: 5 },
  { titulo: "Ponciá Vicêncio", autor: "Conceição Evaristo", categoria: "Literatura Brasileira", codigo_barras: "9788534705318", classificacao_etaria: 14, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "Grande Sertão: Veredas", autor: "João Guimarães Rosa", categoria: "Literatura Brasileira", codigo_barras: "9788535931983", classificacao_etaria: 14, quantidade_total: 2, quantidade_disponivel: 2 },
  { titulo: "O Cortiço", autor: "Aluísio Azevedo", categoria: "Literatura Brasileira", codigo_barras: "9788508134939", classificacao_etaria: 16, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "Torto Arado", autor: "Itamar Vieira Junior", categoria: "Literatura Brasileira", codigo_barras: "9786580309313", classificacao_etaria: 14, quantidade_total: 4, quantidade_disponivel: 3 },
  { titulo: "O Menino Maluquinho", autor: "Ziraldo", categoria: "Infantojuvenil", codigo_barras: "9788506055106", classificacao_etaria: null, quantidade_total: 6, quantidade_disponivel: 6 },
  { titulo: "Reinações de Narizinho", autor: "Monteiro Lobato", categoria: "Infantojuvenil", codigo_barras: "9788525043931", classificacao_etaria: null, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "Marcelo, Marmelo, Martelo", autor: "Ruth Rocha", categoria: "Infantojuvenil", codigo_barras: "9788516071424", classificacao_etaria: null, quantidade_total: 5, quantidade_disponivel: 5 },
  { titulo: "A Droga da Obediência", autor: "Pedro Bandeira", categoria: "Infantojuvenil", codigo_barras: "9788516095826", classificacao_etaria: 10, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "O Pequeno Príncipe", autor: "Antoine de Saint-Exupéry", categoria: "Infantojuvenil", codigo_barras: "9788595081512", classificacao_etaria: null, quantidade_total: 7, quantidade_disponivel: 7 },
  { titulo: "Bisa Bia, Bisa Bel", autor: "Ana Maria Machado", categoria: "Infantojuvenil", codigo_barras: "9788516060244", classificacao_etaria: null, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "1984", autor: "George Orwell", categoria: "Literatura Estrangeira", codigo_barras: "9788535914849", classificacao_etaria: 14, quantidade_total: 4, quantidade_disponivel: 4 },
  { titulo: "A Revolução dos Bichos", autor: "George Orwell", categoria: "Literatura Estrangeira", codigo_barras: "9788535909555", classificacao_etaria: 12, quantidade_total: 5, quantidade_disponivel: 5 },
  { titulo: "Cem Anos de Solidão", autor: "Gabriel García Márquez", categoria: "Literatura Estrangeira", codigo_barras: "9788501012075", classificacao_etaria: 16, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "A Metamorfose", autor: "Franz Kafka", categoria: "Literatura Estrangeira", codigo_barras: "9788571646858", classificacao_etaria: 14, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "Uma Breve História do Tempo", autor: "Stephen Hawking", categoria: "Ciências", codigo_barras: "9788580576467", classificacao_etaria: 12, quantidade_total: 3, quantidade_disponivel: 3 },
  { titulo: "História do Ceará", autor: "Simone de Souza (Org.)", categoria: "História", codigo_barras: "9788575631195", classificacao_etaria: null, quantidade_total: 4, quantidade_disponivel: 4 },
];

async function main() {
  loadEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || (!serviceKey && !publicKey)) {
    console.error(
      "Erro: configure NEXT_PUBLIC_SUPABASE_URL e a chave do Supabase em .env.local."
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey || publicKey);

  // Sem SUPABASE_SERVICE_ROLE_KEY, a política RLS exige um usuário autenticado para inserir obras
  if (!serviceKey) {
    const email = process.env.SEED_USER_EMAIL;
    const password = process.env.SEED_USER_PASSWORD;

    if (!email || !password) {
      console.error(
        "Aviso: a tabela 'obras' exige autenticação (RLS).\n" +
          "Para rodar via terminal, passe SEED_USER_EMAIL e SEED_USER_PASSWORD (de um usuário do Supabase Auth) ou SUPABASE_SERVICE_ROLE_KEY.\n\n" +
          "Exemplo:\n" +
          "  SEED_USER_EMAIL=bibliotecario@choro.ce.gov.br SEED_USER_PASSWORD=suasenha npm run seed:obras\n\n" +
          "Ou copie e execute supabase/seed.sql diretamente no SQL Editor do Supabase."
      );
      process.exit(1);
    }

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      console.error("Falha na autenticação:", authError.message);
      process.exit(1);
    }
  }

  const { data, error } = await supabase
    .from("obras")
    .upsert(OBRAS_SEED, { onConflict: "codigo_barras", ignoreDuplicates: true })
    .select("id");

  if (error) {
    console.error("Erro ao povoar obras:", error.message);
    process.exit(1);
  }

  console.log(
    `Povoamento concluído! ${data?.length ?? 0} nova(s) obra(s) inserida(s) (duplicadas ignoradas).`
  );
}

main();
