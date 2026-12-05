# Controle de Estoque — Day Pharma

Aplicação web para controlar o estoque de produtos farmacêuticos **por produto, lote e local**.
Com ela é possível:

- listar produtos e lotes;
- buscar por nome, código ou lote e filtrar por local;
- registrar entradas e saídas, sem nunca deixar o saldo negativo;
- ver alertas de lotes vencidos ou perto do vencimento;
- ver os produtos abaixo do estoque mínimo;
- consultar o histórico de movimentações, com filtros por produto/lote, tipo e período;
- acompanhar indicadores: unidades em estoque, lotes, alertas e saídas dos últimos 30 dias;
- entrar com login: o perfil **operador** registra movimentações e o perfil **consulta** só visualiza.

Funciona no computador (tabelas) e no celular (cards).

## Tecnologias e por quê

| Tecnologia | Por que escolhi |
|---|---|
| **Python + FastAPI** | API curta e legível. Valida os dados com Pydantic e gera a documentação em `/docs` sem esforço extra. |
| **SQLite com `sqlite3` puro** | Não precisa instalar servidor de banco. Com 3 tabelas, o SQL escrito à mão fica claro e mostra exatamente o que acontece (transação, `CHECK`, `UPDATE` condicional). |
| **HTML + CSS + JavaScript puro** | Sem build nem framework. O próprio FastAPI serve os arquivos, então **um único comando sobe tudo**. |
| **pytest** | Testes das regras de negócio contra um banco SQLite novo a cada teste. |
| **Docker** | Sobe a aplicação com um comando, sem instalar Python. O banco fica num volume e sobrevive a reinícios. |
| **JWT (PyJWT) + scrypt** | Login sem estado no servidor: o token carrega o usuário e o papel. As senhas são guardadas com `scrypt` e sal, da própria biblioteca padrão do Python. |

## Como rodar

Antes de tudo, crie o arquivo `.env` a partir do exemplo e troque as senhas:

```bash
cp .env.example .env        # Windows (PowerShell): Copy-Item .env.example .env
```

O `.env` está no `.gitignore`: senhas e chaves nunca vão para o repositório.

### Com Docker (mais simples)

```bash
docker compose up --build
```

Abra http://127.0.0.1:8000. O banco fica no volume `banco`. Para voltar aos dados iniciais, rode `docker compose down -v` e suba de novo.

### Sem Docker

Pré-requisito: **Python 3.10 ou superior**.

```bash
# 1. Criar e ativar um ambiente virtual
python -m venv .venv
.venv\Scripts\activate        # Windows
source .venv/bin/activate     # Linux / macOS

# 2. Instalar as dependências (o -dev inclui as de teste)
pip install -r requirements-dev.txt

# 3. Subir a aplicação
uvicorn app.main:app --reload
```

Depois é só abrir:

- **Aplicação:** http://127.0.0.1:8000
- **Documentação da API (Swagger):** http://127.0.0.1:8000/docs

Na primeira execução, o arquivo `estoque.db` é criado e preenchido com os dados de `dados/`.
Para voltar ao estado inicial, apague o `estoque.db` e suba a aplicação de novo.

### Usuários de demonstração

São criados ao iniciar a aplicação, com as senhas do `.env`:

| Usuário | Papel | Pode |
|---|---|---|
| `operador` | operador | ver tudo e registrar entradas e saídas |
| `consulta` | consulta | só ver (o botão Movimentar não aparece, e a API responde 403) |

Se mudar uma senha no `.env`, basta reiniciar a aplicação.

### Variáveis de ambiente

| Variável | Para quê | Padrão |
|---|---|---|
| `ESTOQUE_SENHA_OPERADOR` | Senha do usuário `operador` | sem senha, o usuário não é criado |
| `ESTOQUE_SENHA_CONSULTA` | Senha do usuário `consulta` | sem senha, o usuário não é criado |
| `ESTOQUE_JWT_SEGREDO` | Chave que assina os tokens | uma chave temporária, e os logins caem a cada reinício |
| `ESTOQUE_DB` | Caminho do arquivo do banco | `estoque.db` na raiz (no Docker: `/data/estoque.db`) |
| `PORT` | Porta do servidor, só no Docker (serviços de hospedagem definem sozinhos) | `8000` |

### Testes

```bash
pytest
```

No GitHub, o workflow `.github/workflows/testes.yml` roda a cada push:

- o `pytest`;
- a construção da imagem Docker, subindo o container e conferindo que a página responde, a API sem login devolve 401 e o login funciona.

Os testes cobrem:

- saída maior que o saldo é recusada (409) e o saldo não muda;
- entrada e saída atualizam o saldo e geram histórico;
- saída do saldo exato zera o lote;
- quantidade zero, negativa, decimal ou em texto é recusada (422);
- tipo obrigatório e lote inexistente (404);
- alertas de vencimento (com data fixa) e de estoque mínimo com os dados iniciais;
- busca, filtro e consistência da carga: a soma das movimentações de cada lote bate com a quantidade dele;
- filtros do histórico (tipo, produto/lote, período no fuso de São Paulo, período invertido → 400), paginação e indicadores;
- autenticação: toda rota da API sem login → 401, token expirado ou adulterado → 401, senha errada → 401, perfil consulta tentando movimentar → 403 sem mudar o saldo, quem registrou fica no histórico e a senha nunca é gravada em texto.

## Publicação online

O projeto já vem pronto para o [Render](https://render.com), que constrói o `Dockerfile`:

1. Suba o repositório para o GitHub.
2. No Render: **New → Blueprint** e escolha o repositório. O `render.yaml` cria o serviço.
3. Quando o Render pedir, preencha `ESTOQUE_SENHA_OPERADOR` e `ESTOQUE_SENHA_CONSULTA`. A chave JWT é gerada sozinha.

No plano gratuito não há disco persistente: a cada novo deploy ou quando o serviço "dorme" por inatividade, o banco volta aos dados iniciais. Para uma demonstração isso é até útil. Para uso real, bastaria um disco persistente montado em `/data`. O primeiro acesso depois de um tempo parado pode levar uns 30 segundos.

## Estrutura

```
app/
├── main.py       # rotas da API e arquivos estáticos
├── auth.py       # login: senhas (scrypt), tokens JWT e papéis
├── config.py     # variáveis de ambiente e leitura do .env
├── database.py   # conexão, criação das tabelas e carga inicial
├── estoque.py    # regras de negócio e consultas
├── schemas.py    # modelos Pydantic (entrada e respostas)
├── erros.py      # formato único de erro em português
└── static/       # index.html, style.css, app.js
dados/            # carga inicial (JSON fornecido no desafio)
tests/            # testes com pytest
Dockerfile, docker-compose.yml
render.yaml       # publicação no Render
.github/workflows/testes.yml  # CI: testes + imagem Docker
```

## Banco de dados

```mermaid
erDiagram
    produtos ||--o{ lotes : possui
    lotes ||--o{ movimentacoes : registra
    usuarios ||--o{ movimentacoes : "registra (pelo login)"
    produtos {
        int id PK
        text codigo UK
        text nome
        text categoria
        int estoque_minimo
    }
    lotes {
        int id PK
        int produto_id FK
        text lote
        text validade
        text local
        int quantidade "CHECK >= 0"
    }
    movimentacoes {
        int id PK
        int lote_id FK
        text tipo "ENTRADA ou SAIDA"
        int quantidade "CHECK > 0"
        text data "UTC"
        text observacao
        text usuario "login de quem registrou"
    }
    usuarios {
        int id PK
        text login UK
        text nome
        text papel "operador ou consulta"
        text senha_hash "scrypt + sal"
    }
```

Um mesmo lote não pode se repetir no mesmo local para o mesmo produto: `UNIQUE (produto_id, lote, local)`.

## Endpoints principais

Todas as rotas `/api` exigem o cabeçalho `Authorization: Bearer <token>`, exceto o login. No `/docs`, faça o login, copie o `token` e cole no botão **Authorize**.

| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/auth/login` | `{"login": "operador", "senha": "..."}` → `{token, tipo, usuario}`. O token vale 8 horas. |
| GET | `/api/auth/eu` | Usuário dono do token (nome e papel). |
| GET | `/api/produtos?busca=&local=` | Produtos com seus lotes. A busca olha nome, código e lote e ignora maiúsculas e acentos. Cada produto traz `saldo_total` (todos os locais) e cada lote traz `dias_para_vencer`. |
| GET | `/api/locais` | Locais existentes, para o filtro. |
| POST | `/api/movimentacoes` | Registra entrada ou saída (só operador): `{"lote_id": 102, "tipo": "SAIDA", "quantidade": 5, "observacao": "..."}` |
| GET | `/api/movimentacoes?busca=&tipo=&de=&ate=&limite=20&deslocamento=0` | Histórico, do mais recente ao mais antigo, paginado: `{itens, total, limite, deslocamento}`. As datas (`AAAA-MM-DD`) contam dias inteiros no fuso de São Paulo. |
| GET | `/api/indicadores` | Unidades em estoque, lotes com saldo, locais, vencidos, vencendo em 90 dias, abaixo do mínimo e saídas dos últimos 30 dias. |
| GET | `/api/alertas/vencimento?dias=90` | `vencidos` e `a_vencer`, ordenados pela validade. |
| GET | `/api/alertas/estoque-minimo` | Produtos abaixo do mínimo, com saldo total, mínimo e quanto falta. |

**Erros.** Todos seguem o mesmo formato:

```json
{ "erro": "Saldo insuficiente: disponível 18, solicitado 25.", "campos": { "...": "..." } }
```

O campo `campos` só aparece em erros de validação. Os códigos usados são:

| Código | Quando |
|---|---|
| 400 | JSON mal formado ou período invertido no histórico |
| 401 | Sem login, senha errada, sessão expirada ou token inválido |
| 403 | Perfil de consulta tentando registrar movimentação |
| 404 | Lote não encontrado |
| 409 | Saldo insuficiente |
| 422 | Dados inválidos |
| 500 | Erro inesperado, com mensagem genérica |

## Decisões tomadas

- **Saída nunca deixa o saldo negativo.** A saída é um único `UPDATE lotes SET quantidade = quantidade - ? WHERE id = ? AND quantidade >= ?`. Ele roda na mesma transação que grava o histórico. Se nenhuma linha mudar, nada é gravado e a API responde 409 com o saldo disponível. Assim, duas saídas simultâneas não conseguem passar juntas pela checagem. O `CHECK (quantidade >= 0)` no banco é a última barreira. O front também valida antes de enviar, mas a regra que vale é a do back-end.
- **Saldo inicial.**
  - Os lotes 101 e 103 já tinham movimentações no arquivo, e elas fecham com a quantidade (100 − 14 = 86 e 35 − 6 = 29).
  - Os demais lotes ganham uma movimentação de ENTRADA chamada "Saldo inicial", com a data da carga. Assim, o histórico de cada lote sempre soma a quantidade atual (há um teste para isso).
  - A carga só roda com o banco vazio, então reiniciar a aplicação não duplica dados.
- **Estoque mínimo é por produto.** O saldo total é a soma dos lotes em **todos os locais** e é comparado com o `estoqueMinimo`. Ex.: Dipirona tem 86 (CENTRAL) + 18 (FRACIONADOS) = 104, acima do mínimo de 40. Lotes vencidos ainda entram nessa soma (veja "O que eu faria a seguir").
- **Vencimento.**
  - Prazo padrão de **90 dias**, ajustável na tela e na API (`?dias=`).
  - "Hoje" é calculado no fuso **America/Sao_Paulo**, para o dia não virar às 21h por causa do UTC.
  - Um lote que vence hoje ainda não conta como vencido.
  - Lotes com saldo zero não geram alerta.
- **Entrada só em lote existente.** O cadastro de lote novo ficou fora do escopo.
- **Histórico imutável.** Não existem rotas para editar ou apagar movimentações. Cada uma grava quem a registrou; as da carga aparecem como "carga inicial".
- **Login.**
  - O token JWT (HS256) vale 8 horas e carrega o login, o nome e o papel. O servidor não guarda sessões.
  - A tela guarda o token no `sessionStorage`: ele some ao fechar a aba. Se o token expira, a tela volta para o login explicando o motivo.
  - Senha errada e usuário inexistente recebem a mesma mensagem, para não revelar quais usuários existem.
  - A página e o `/docs` são públicos; os dados (`/api`) não.

### Interface

- **Menu no topo** com três seções (Estoque, Alertas, Histórico). Só a seção escolhida aparece, e o endereço muda (`#alertas`), então dá para compartilhar o link.
- **Lotes agrupados por produto.** No cabeçalho de cada produto, uma barra mostra o saldo total e um traço marca o mínimo. A barra fica vermelha quando falta estoque.
- **Tarja lateral em cada lote**, como a de uma caixa de remédio: verde no prazo, âmbar vencendo em até 90 dias, vermelha vencido, cinza sem saldo.
- **Prévia do saldo** no diálogo de movimentação, enquanto a pessoa digita. Ela já avisa quando a saída é maior que o disponível.
- **Fonte Atkinson Hyperlegible**, criada pelo Braille Institute para leitura fácil. É carregada do Google Fonts; sem internet, a página usa a fonte do sistema.

### Acessibilidade

- Todos os campos têm label.
- O foco fica visível na navegação por teclado.
- O diálogo de movimentação usa o `<dialog>` nativo, que prende o foco e fecha com Esc.
- Mensagens de sucesso e erro ficam em regiões `aria-live`.
- Os status (vencido, abaixo do mínimo, entrada/saída) usam ícone e texto, não só cor.
- Há um link "Pular para o conteúdo".
- Ao trocar de seção, o foco vai para o título dela.
- Depois de registrar uma movimentação, o foco volta para o botão do lote.
- A animação de destaque respeita `prefers-reduced-motion`.

## O que eu faria a seguir com mais tempo

- **Gestão de usuários** pela tela (hoje só existem os dois de demonstração) e limite de tentativas de login.
- **Cadastro de novos lotes** e **transferência entre locais**.
- **FEFO**: sugerir na saída o lote que vence primeiro.
- Tirar lotes vencidos do saldo do estoque mínimo, ou mostrar as duas visões.
- Testes do front-end (por exemplo, com Playwright) no mesmo CI.
- Banco persistente na publicação (disco no Render ou PostgreSQL).
