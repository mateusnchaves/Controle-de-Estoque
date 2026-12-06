# Controle de Estoque

Aplicação web para controlar o estoque de produtos farmacêuticos **por produto, lote e local**.

- Listar produtos e lotes, buscar por nome, código ou lote e filtrar por local.
- Registrar entradas e saídas. **Uma saída nunca deixa o saldo negativo**, nem com acessos simultâneos.
- Ver lotes vencidos ou perto do vencimento e produtos abaixo do estoque mínimo.
- Consultar o histórico de movimentações, com filtros e paginação.
- Acompanhar indicadores do estoque.
- Entrar com login. O perfil **operador** registra movimentações; o perfil **consulta** só visualiza.

Funciona no computador e no celular.

## Stack e por quê

| Camada | Tecnologia | Por que |
|---|---|---|
| Back-end | **Java 21 + Spring Boot 4** | Organização em camadas (controller, service, repository) padrão de mercado, injeção de dependências e validação declarativa. |
| Persistência | **Spring Data JPA + Flyway** | O JPA cuida do mapeamento; o Flyway versiona o esquema e a carga inicial em SQL, então o banco nasce igual em qualquer máquina. |
| Banco | **MySQL 8.4** | Banco relacional com `CHECK`, chaves estrangeiras e transações. O collation `utf8mb4_0900_ai_ci` deixa a busca sem diferenciar maiúsculas nem acentos. |
| Segurança | **Spring Security (OAuth2 Resource Server) + JWT** | Login sem estado no servidor, papéis por rota e senhas com BCrypt, usando o que o próprio Spring oferece. |
| Front-end | **Next.js (App Router) + TypeScript + Tailwind** | Rotas por pasta, tipagem das respostas da API e estilos utilitários sem biblioteca de componentes. |
| Testes | **JUnit 5 + MockMvc + Testcontainers** | Os testes rodam contra um **MySQL de verdade** em container, não contra um banco "parecido". |
| Infra | **Docker Compose + GitHub Actions** | Um comando sobe tudo; o CI testa o back-end, o front-end e o sistema completo a cada push. |

## Arquitetura

```mermaid
flowchart LR
    N[Navegador] -->|páginas e /api| F[Next.js :3000]
    F -->|rewrite /api/* | B[Spring Boot :8080]
    B -->|JPA| M[(MySQL 8.4)]
```

O navegador só conversa com o Next. O Next encaminha `/api/*` para a API Java. Front e API ficam na mesma origem, sem precisar de CORS.

## Como rodar

Antes de tudo, crie o `.env` a partir do exemplo e troque as senhas:

```bash
cp .env.example .env        # Windows (PowerShell): Copy-Item .env.example .env
```

O `.env` está no `.gitignore`: senhas e chaves nunca vão para o repositório.

### Com Docker (recomendado)

```bash
docker compose up --build
```

| O quê | Onde |
|---|---|
| Aplicação | http://localhost:3000 |
| API | http://localhost:8080 |
| Documentação da API (Swagger) | http://localhost:8080/docs |

Para voltar aos dados iniciais: `docker compose down -v` e suba de novo.

### Sem Docker

Pré-requisitos: **JDK 21**, **Node 20+** e um **MySQL 8** rodando.

1. Crie o banco e o usuário no MySQL:

   ```sql
   CREATE DATABASE estoque;
   CREATE USER 'estoque'@'%' IDENTIFIED BY 'sua-senha';
   GRANT ALL ON estoque.* TO 'estoque'@'%';
   ```

2. Suba a API. As tabelas e a carga inicial são criadas pelo Flyway na primeira execução.

   ```bash
   cd backend
   # exporte as variáveis do .env (ESTOQUE_*, DB_SENHA) e, se precisar, DB_URL e DB_USUARIO
   ./mvnw spring-boot:run
   ```

3. Suba o front-end:

   ```bash
   cd frontend
   npm install
   npm run dev          # http://localhost:3000 (usa a API em http://localhost:8080)
   ```

### Usuários de demonstração

São criados quando a API sobe, com as senhas do `.env`:

| Usuário | Perfil | Pode |
|---|---|---|
| `operador` | OPERADOR | ver tudo e registrar entradas e saídas |
| `consulta` | CONSULTA | só ver: o botão Movimentar não aparece e a API responde 403 |

### Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `ESTOQUE_SENHA_OPERADOR`, `ESTOQUE_SENHA_CONSULTA` | Senhas dos usuários de demonstração (sem senha, o usuário não é criado) |
| `ESTOQUE_JWT_SEGREDO` | Chave que assina os tokens, com no mínimo 32 caracteres |
| `DB_SENHA`, `DB_ROOT_SENHA` | Senhas do MySQL no Docker Compose |
| `DB_URL`, `DB_USUARIO` | Conexão com o banco, quando roda sem Docker (padrão: `localhost:3306/estoque`, usuário `estoque`) |
| `API_URL` | No front-end, endereço da API (padrão: `http://localhost:8080`) |

## Publicação (gratuita)

| Parte | Onde | Observação |
|---|---|---|
| Front-end | **Vercel** (Hobby) | Pasta `frontend`, variável `API_URL` com o endereço da API. |
| API | **Render** (web service gratuito, pelo [`render.yaml`](render.yaml)) | Dorme após 15 minutos sem uso; o primeiro acesso leva cerca de 1 minuto. A tela avisa que o servidor está iniciando. |
| Banco | **TiDB Cloud Starter** | Compatível com MySQL, gratuito. |

O TiDB vem com os `CHECK` desligados por padrão (`tidb_enable_check_constraint`). Na versão publicada, a regra do saldo continua garantida pelo `UPDATE` condicional e pela validação da API; só a "última barreira" no banco não existe ali. No Docker e no CI, que usam MySQL, o `CHECK` vale normalmente. Testei a API contra um TiDB 8.5 local antes de publicar: migrations, busca sem acento, regra de saldo, alertas e filtros se comportaram igual ao MySQL.

## Testes

```bash
cd backend && ./mvnw test        # precisa do Docker rodando (Testcontainers sobe um MySQL 8.4)
cd frontend && npm run lint && npx tsc --noEmit
```

São **64 testes no back-end**, todos contra MySQL real:

| Tema | O que é verificado |
|---|---|
| Regra de saldo | Saída maior que o saldo → 409 e saldo inalterado. Saída exata zera o lote. Entrada soma. |
| Concorrência | 20 saídas simultâneas de 1 unidade num lote com 18 → exatamente 18 aceitas, saldo 0. |
| Validação | Quantidade `0`, negativa, `2.5`, `"5"` ou ausente → 422. Tipo inválido e JSON quebrado também são tratados. |
| Alertas | Vencimento com "hoje" fixo (vencidos separados, vence hoje, lote zerado) e estoque mínimo somando os locais. |
| Histórico | Filtros por tipo, produto/lote e período (no fuso de São Paulo), paginação e indicadores. |
| Autenticação | 401 sem login, com token expirado ou adulterado. 403 para o perfil consulta. Senha nunca gravada em texto. |
| Carga inicial | A soma das movimentações de cada lote bate com a quantidade. O `CHECK` do banco recusa saldo negativo. |

No GitHub, o workflow [`ci.yml`](.github/workflows/ci.yml) roda os testes do back-end, o lint e o build do front-end e, por fim, sobe o sistema completo com `docker compose` para um teste de fumaça.

## Estrutura

```
backend/                        API Java (Spring Boot)
└── src/main/java/com/desafio/estoque/
    ├── controller/   rotas HTTP: Estoque, Movimentacao, Alerta, Indicador, Auth
    ├── service/      regras de negócio: saldo, alertas, indicadores, login
    ├── repository/   Spring Data JPA + Specifications (filtros)
    ├── domain/       entidades: Produto, Lote, Movimentacao, Usuario + enums
    ├── dto/          records de entrada e saída da API
    ├── security/     JWT, regras de acesso, respostas 401/403, usuários de demonstração
    ├── exception/    erros de negócio e tratador global (formato único em português)
    └── config/       propriedades, relógio (fuso) e Swagger
└── src/main/resources/db/migration/   Flyway: V1 tabelas, V2 carga inicial

frontend/                       Next.js (App Router)
└── src/
    ├── app/          rotas: /login e, no grupo (painel), /estoque, /alertas, /historico
    ├── components/   ui/ (Botao, Campo, Pilula, Tarja…), estoque/, alertas/, historico/, layout/
    ├── lib/          api.ts (toda a comunicação com o back-end), sessao.tsx, formatos, validação
    ├── hooks/        useConsulta (carregando/erro/dados), useAtraso (debounce)
    └── types/        tipos das respostas da API

dados/                          JSON fornecidos no desafio (origem da carga inicial)
docker-compose.yml              MySQL + API + front-end
```

## Banco de dados

```mermaid
erDiagram
    produtos ||--o{ lotes : possui
    lotes ||--o{ movimentacoes : registra
    produtos {
        bigint id PK
        varchar codigo UK
        varchar nome
        varchar categoria
        int estoque_minimo "CHECK >= 0"
    }
    lotes {
        bigint id PK
        bigint produto_id FK
        varchar codigo
        date validade
        varchar local_estoque "CENTRAL, FRACIONADOS, CONTROLADOS, VOLUMOSOS"
        int quantidade "CHECK >= 0"
    }
    movimentacoes {
        bigint id PK
        bigint lote_id FK
        varchar tipo "ENTRADA ou SAIDA"
        int quantidade "CHECK > 0"
        datetime data_hora "UTC"
        varchar observacao
        varchar usuario "login de quem registrou"
    }
    usuarios {
        bigint id PK
        varchar login UK
        varchar nome
        varchar papel "OPERADOR ou CONSULTA"
        varchar senha_hash "BCrypt"
    }
```

Um lote não se repete no mesmo local para o mesmo produto: `UNIQUE (produto_id, codigo, local_estoque)`.

## API

Todas as rotas `/api` exigem `Authorization: Bearer <token>`, exceto o login. No Swagger (`/docs`), faça o login, copie o `token` e cole no botão **Authorize**.

| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/auth/login` | `{"login", "senha"}` → `{token, tipo, expiraEm, usuario}`. O token vale 8 horas. |
| GET | `/api/auth/eu` | Usuário dono do token. |
| GET | `/api/produtos?busca=&local=` | Produtos com seus lotes. Cada produto traz `saldoTotal` (todos os locais); cada lote, `diasParaVencer`. |
| GET | `/api/locais` | Locais de estoque. |
| POST | `/api/movimentacoes` | Entrada ou saída (só OPERADOR): `{"loteId": 102, "tipo": "SAIDA", "quantidade": 5, "observacao": "..."}` |
| GET | `/api/movimentacoes?busca=&tipo=&de=&ate=&pagina=0&tamanho=20` | Histórico paginado, do mais recente ao mais antigo. |
| GET | `/api/alertas/vencimento?dias=90` | `vencidos` e `aVencer`, ordenados pela validade. |
| GET | `/api/alertas/estoque-minimo` | Produtos abaixo do mínimo, com saldo total, mínimo e quanto falta. |
| GET | `/api/indicadores` | Unidades, lotes, locais, vencidos, vencendo, abaixo do mínimo e saídas dos últimos 30 dias. |

**Erros** têm sempre o mesmo formato. O campo `campos` aparece só em erros de validação:

```json
{ "erro": "Saldo insuficiente: disponível 18, solicitado 25." }
```

| Código | Quando |
|---|---|
| 400 | JSON mal formado ou período invertido no histórico |
| 401 | Sem login, senha errada, sessão expirada ou token inválido |
| 403 | Perfil de consulta tentando registrar movimentação |
| 404 | Lote ou endereço inexistente |
| 409 | Saldo insuficiente |
| 422 | Dados inválidos |
| 500 | Erro inesperado (o detalhe fica só no log) |

## Decisões tomadas

- **Saldo nunca negativo, de forma atômica.**
  - A saída é um único `UPDATE lotes SET quantidade = quantidade - :q WHERE id = :id AND quantidade >= :q`, dentro de `@Transactional`, junto com a gravação do histórico.
  - Se nenhuma linha mudar, nada é gravado e a API responde 409 com o saldo disponível.
  - O MySQL trava a linha durante o `UPDATE`, então duas saídas simultâneas não passam juntas (há um teste com 20 threads).
  - O `CHECK (quantidade >= 0)` é a última barreira.
  - O front valida antes de enviar, mas quem decide é o back-end.
- **Saldo inicial.**
  - Os lotes 101 e 103 já tinham movimentações no arquivo, e elas fecham com a quantidade (100 − 14 = 86; 35 − 6 = 29).
  - Os demais ganham uma ENTRADA "Saldo inicial" datada do início do período dos dados (20/11/2026), antes da primeira movimentação real.
  - Assim, a soma do histórico de cada lote sempre bate com a quantidade (há um teste para isso).
- **Estoque mínimo é por produto.** O saldo total soma os lotes de **todos os locais** e é comparado com o mínimo. Ex.: Dipirona tem 86 + 18 = 104, acima de 40. A soma aparece mesmo quando a tela está filtrada por local.
- **Vencimento.**
  - Prazo padrão de **90 dias**, ajustável na tela e na API.
  - "Hoje" vem de um `Clock` no fuso **America/Sao_Paulo**, para o dia não virar às 21h por causa do UTC. Nos testes, o relógio é fixo.
  - Um lote que vence hoje ainda não está vencido. Lotes zerados não geram alerta.
- **Datas.** As movimentações são gravadas em UTC. Os filtros de período consideram dias inteiros em São Paulo.
- **Histórico imutável.** Não há rota para editar ou apagar movimentações, e a entidade não tem setters. Cada movimentação grava quem a registrou.
- **Login.**
  - O token JWT vale 8 horas e o servidor não guarda sessão.
  - O front guarda o token no `sessionStorage`, que some ao fechar a aba. Se o token expira, a tela volta ao login explicando o motivo.
  - Senha errada e usuário inexistente recebem a mesma mensagem, para não revelar quais usuários existem.
- **Entrada só em lote existente.** O cadastro de lote ficou fora do escopo.

## Interface e acessibilidade

- **Lotes agrupados por produto.**
  - Uma barra mostra o saldo total, e um traço marca o mínimo; a barra fica vermelha quando falta estoque.
  - Cada lote tem uma **tarja lateral** de status: verde no prazo, âmbar vencendo, vermelha vencido, cinza sem saldo.
- **Prévia do saldo** no diálogo de movimentação: a tela avisa antes do envio quando a saída passa do disponível.
- **Responsivo.** Tabelas no computador e cards no celular.
- **Acessibilidade.**
  - Labels em todos os campos e foco visível.
  - `<dialog>` nativo, que prende o foco e fecha com Esc.
  - Avisos em regiões `aria-live`.
  - Status com ícone e texto, não só cor.
  - Link "Pular para o conteúdo".
  - Fonte Atkinson Hyperlegible.

## Evolução

A primeira versão foi feita em Python (FastAPI + SQLite + HTML/JS puro) e está preservada na tag [`v1-python`](../../tree/v1-python). Esta versão migrou para Java/Spring Boot + MySQL + Next.js, mantendo as mesmas regras e reescrevendo os testes contra MySQL real.

## O que eu faria a seguir

- **Publicação sem "sono":** um plano pago ou uma VM própria rodando o `docker compose`, com MySQL de verdade e sem a espera de 1 minuto.
- **Cadastros:** novos lotes e produtos, e transferência entre locais.
- **FEFO:** sugerir na saída o lote que vence primeiro.
- **Mínimo sem vencidos:** tirar lotes vencidos do saldo do estoque mínimo, ou mostrar as duas visões.
- **Usuários:** gestão pela tela e limite de tentativas de login.
- **Testes de ponta a ponta no front-end** (Playwright) no mesmo CI.
