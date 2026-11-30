# 📚 SisBib-Choró

Sistema web de gestão de acervo e empréstimos desenvolvido para a **Biblioteca Municipal de Choró**. O projeto visa substituir o controle manual feito em cadernos de papel por uma solução digital moderna, reduzindo a perda de histórico e o extravio de livros.

---

## 🎯 Sobre o Projeto

O **SisBib-Choró** permite informatizar a rotina de atendimento da recepção da biblioteca, além de oferecer consulta pública remota para os leitores do município e painéis de indicadores para a **Secretaria Municipal de Cultura e Educação**.

### Principais Funcionalidades

- **Gestão de Leitores (`RF01`–`RF03`):** Cadastro e identificação rápida por nome, documento ou matrícula (com suporte a leitor de código de barras).
- **Gestão de Acervo (`RF04`–`RF07`):** Catalogação de obras com título, autor, categoria, quantidade de exemplares e classificação etária.
- **Controle de Empréstimos e Devoluções (`RF08`–`RF15`):** Registro ágil com leitura de código de barras, atualização automática de estoque e histórico completo por leitor.
- **Regras Automatizadas e Bloqueios (`RF16`–`RF19`):** Validação automática de limite de livros, pendências em atraso, suspensão temporária e restrição por faixa etária.
- **Notificações (`RF20`–`RF21`):** Envio de lembretes de devolução (1 dia antes do vencimento) e avisos de atraso ao telefone cadastrado do leitor.
- **Consulta Pública Remota (`RF22`–`RF23`):** Interface responsiva e acessível (WCAG 2.1 AA) para consulta de disponibilidade do acervo e verificação de empréstimos em aberto pelo leitor.
- **Relatórios Gerenciais (`RF24`–`RF26`):** Indicadores de adoção do sistema, ranking de obras mais emprestadas e percentual de devoluções em atraso por período.
- **Operação Offline e Sincronização (`RNF12`):** Capacidade de registrar empréstimos e devoluções na recepção mesmo durante quedas de conexão com a internet, sincronizando os dados automaticamente após o restabelecimento.

### Fora do Escopo (v1.0)
- Controle de lotação ou fluxo de pessoas no espaço físico;
- Cobrança financeira online de multas (penalidades limitam-se à suspensão de novos empréstimos);
- Aquisição automatizada de novos exemplares;
- Disponibilização de livros digitais (e-books).

---

## 👥 Perfis de Usuário

| Perfil | Descrição |
| :--- | :--- |
| **Bibliotecário** | Opera o sistema na recepção, cadastra obras e leitores, e registra empréstimos e devoluções. |
| **Leitor** | Estudante ou morador de Choró que consulta a disponibilidade do acervo e seus empréstimos ativos pelo celular ou computador. |
| **Gestor da Secretaria** | Representante da Secretaria Municipal de Cultura e Educação com acesso aos relatórios e indicadores de uso do acervo. |

---

## 📏 Regras de Negócio

- **`RN01` Prazo de Empréstimo:** 14 dias corridos a partir da data de retirada.
- **`RN02` Limite Simultâneo:** Cada leitor pode manter no máximo **3 livros** emprestados ao mesmo tempo.
- **`RN03` Bloqueio por Atraso:** Leitores com qualquer devolução em atraso ficam impedidos de retirar novos livros até regularizarem a pendência.
- **`RN04` Suspensão Penal:** Após devolver uma obra com atraso, o leitor fica suspenso de novos empréstimos por **1 dia para cada dia de atraso**.
- **`RN05` Classificação Etária:** Obras só podem ser emprestadas a leitores com idade igual ou superior à classificação indicativa da obra (obras sem classificação são livres).
- **`RN06` Exclusividade de Exemplar:** Um exemplar físico só pode estar vinculado a um único empréstimo ativo por vez.
- **`RN07` Dados Obrigatórios do Leitor:** Nome completo, matrícula única, documento de identificação, data de nascimento e telefone.

---

## 🛠️ Stack Tecnológica

O projeto utiliza tecnologias de código aberto e sem custo de licenciamento para o município (`RES01`):

- **Framework Web:** [Next.js](https://nextjs.org/) (React)
- **Banco de Dados & Autenticação:** [Supabase](https://supabase.com/) (PostgreSQL, Auth, Row Level Security e Backups diários)
- **Controle de Versão:** [Git](https://git-scm.com/) & [GitHub](https://github.com/)
- **Hospedagem & CI/CD:** [Vercel](https://vercel.com/)

---

## 🚀 Como Executar o Projeto Localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/) (v18 ou superior)
- Gerenciador de pacotes (`npm`, `yarn`, `pnpm` ou `bun`)
- Conta e projeto configurados no [Supabase](https://supabase.com/)

### Passo a passo

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/SEU-USUARIO/RDS-SisBib.git
   cd RDS-SisBib
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Configure as variáveis de ambiente:**
   Crie um arquivo `.env.local` na raiz do projeto com as credenciais do seu projeto Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=sua_url_do_supabase
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sua_chave_anon_do_supabase
   ```

4. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```

5. **Acesse no navegador:**
   Abra `http://localhost:3000`.

---

## 🔒 Segurança, Acessibilidade e Conformidade

- **LGPD (`RES03`, `RNF10`):** Dados pessoais dos leitores (nome, documento, matrícula, data de nascimento e telefone) são restritos a operadores autenticados e nunca são expostos em rotas ou telas públicas.
- **Autenticação (`RNF09`):** Todas as rotas administrativas (Bibliotecário e Gestor) exigem autenticação com senha mínima de 8 caracteres.
- **Acessibilidade (`RNF07`, `RNF08`):** Telas públicas seguem as diretrizes **WCAG 2.1 nível AA** e possuem layout responsivo adaptado para telas móveis a partir de `360px` de largura.
- **Desempenho e Portabilidade (`RNF01`–`RNF04`):** Otimizado para carregar rapidamente em computadores com recursos modestos (2 GB de RAM e conexão de 2 Mbps).

---

## 👨‍💻 Equipe

Projeto desenvolvido pela **Turma 01A**:

- **Antonio Vinícius Silva Santos - 582138**
- **Chrystian Kevine Marques de Lima - 582269**
- **Izabel Brito de Melo - 581627**
- **João Pedro Mesquita Pereira - 578373**
- **Sebastian Esses Nobre - 579215**
