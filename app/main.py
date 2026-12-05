"""Aplicação FastAPI: API em /api, documentação em /docs."""

import sqlite3
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles

from app import estoque
from app.auth import autenticar, criar_token, exigir_operador, usuario_atual
from app.database import iniciar_banco, obter_conexao
from app.erros import registrar_tratadores
from app.schemas import (
    AlertasVencimento,
    Credenciais,
    Erro,
    Indicadores,
    Movimentacao,
    NovaMovimentacao,
    PaginaMovimentacoes,
    Produto,
    ProdutoAbaixoDoMinimo,
    Sessao,
    Usuario,
)


@asynccontextmanager
async def ciclo_de_vida(app: FastAPI):
    iniciar_banco()
    yield


DESCRICAO = """
API para consultar o estoque por **produto, lote e local** e registrar entradas e saídas.

## Como testar por aqui

1. Abra **Autenticação → POST /api/auth/login**, clique em *Try it out* e envie o usuário e a
   senha (`operador` ou `consulta`; as senhas ficam no `.env`).
2. Copie o valor de `token` da resposta.
3. Clique em **Authorize** (cadeado, no topo), cole o token e confirme.

Pronto: as outras rotas passam a responder. O perfil `consulta` lê tudo, mas recebe **403**
ao tentar registrar uma movimentação.

## Erros

Todos os erros têm o mesmo formato, com mensagem em português:

```json
{ "erro": "Saldo insuficiente: disponível 18, solicitado 25." }
```

Erros de validação (422) trazem também `campos`, com a mensagem de cada campo inválido.

## Datas

Datas de validade e filtros usam `AAAA-MM-DD`. "Hoje" e os períodos consideram o fuso
**America/Sao_Paulo**; as datas das movimentações são devolvidas em UTC (ISO 8601).
"""

GRUPOS = [
    {"name": "Autenticação", "description": "Login e dados do usuário logado."},
    {"name": "Estoque", "description": "Produtos, lotes e locais, com busca e filtro."},
    {"name": "Movimentações", "description": "Entradas, saídas e o histórico (imutável)."},
    {"name": "Alertas", "description": "Lotes vencidos ou perto do vencimento e produtos abaixo do mínimo."},
    {"name": "Indicadores", "description": "Números gerais para o painel."},
]

app = FastAPI(
    title="Controle de Estoque — Day Pharma",
    description=DESCRICAO,
    version="1.0.0",
    openapi_tags=GRUPOS,
    lifespan=ciclo_de_vida,
)
registrar_tratadores(app)


def erro(descricao: str, exemplo: str) -> dict:
    """Documenta uma resposta de erro no /docs, com um exemplo real da mensagem."""
    return {
        "model": Erro,
        "description": descricao,
        "content": {"application/json": {"example": {"erro": exemplo}}},
    }


# Toda rota da API exige login, exceto o próprio login.
LOGADO = [Depends(usuario_atual)]
SEM_LOGIN = {401: erro("Sem login, sessão expirada ou token inválido", "Faça login para continuar.")}


@app.post(
    "/api/auth/login",
    response_model=Sessao, summary="Entrar (obter token)",
    tags=["Autenticação"],
    responses={401: erro("Usuário ou senha incorretos", "Usuário ou senha incorretos.")},
)
def login(dados: Credenciais, conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Troca usuário e senha por um token válido por 8 horas.

    Use o token no cabeçalho `Authorization: Bearer <token>` (no /docs, botão **Authorize**).
    """
    usuario = autenticar(conexao, dados.login, dados.senha)
    if usuario is None:
        raise HTTPException(401, "Usuário ou senha incorretos.")
    return {"token": criar_token(usuario), "usuario": usuario}


@app.get("/api/auth/eu", response_model=Usuario, summary="Usuário logado", tags=["Autenticação"], responses=SEM_LOGIN)
def quem_sou_eu(usuario: dict = Depends(usuario_atual)):
    """Dados do usuário dono do token (usado pela tela para saber o papel)."""
    return usuario


@app.get(
    "/api/produtos", response_model=list[Produto], summary="Listar produtos e lotes", tags=["Estoque"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def listar_produtos(
    busca: str | None = Query(None, description="Nome, código do produto ou código do lote"),
    local: str | None = Query(None, description="Ex.: CENTRAL, FRACIONADOS"),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Lista os produtos com seus lotes, com busca e filtro por local."""
    return estoque.listar_produtos(conexao, busca, local)


@app.get(
    "/api/locais", response_model=list[str], summary="Listar locais", tags=["Estoque"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def listar_locais(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Locais de estoque existentes, para montar o filtro."""
    return estoque.listar_locais(conexao)


@app.post(
    "/api/movimentacoes",
    response_model=Movimentacao, summary="Registrar entrada ou saída",
    status_code=201,
    tags=["Movimentações"],
    responses={
        400: erro("Corpo da requisição não é um JSON válido",
                  "O corpo da requisição não é um JSON válido."),
        **SEM_LOGIN,
        403: erro("Perfil de consulta não pode movimentar",
                  "Seu perfil é somente de consulta: você pode ver o estoque, "
                  "mas não registrar movimentações."),
        404: erro("Lote não encontrado", "Lote 999 não encontrado."),
        409: erro("Saldo insuficiente para a saída",
                  "Saldo insuficiente: disponível 18, solicitado 25."),
        422: {
            "model": Erro,
            "description": "Dados inválidos",
            "content": {"application/json": {"example": {
                "erro": "A quantidade deve ser um número inteiro maior que zero.",
                "campos": {"quantidade": "A quantidade deve ser um número inteiro maior que zero."},
            }}},
        },
    },
)
def registrar_movimentacao(
    dados: NovaMovimentacao,
    usuario: dict = Depends(exigir_operador),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Registra uma entrada ou saída (só operadores).

    Uma saída nunca deixa o saldo do lote negativo. Quem registrou fica gravado no histórico.
    """
    return estoque.registrar_movimentacao(
        conexao, dados.lote_id, dados.tipo, dados.quantidade, dados.observacao, usuario["login"]
    )


@app.get(
    "/api/movimentacoes",
    response_model=PaginaMovimentacoes, summary="Histórico de movimentações",
    tags=["Movimentações"],
    dependencies=LOGADO,
    responses={
        400: erro("Período invertido", "A data inicial deve ser anterior ou igual à data final."),
        **SEM_LOGIN,
    },
)
def listar_movimentacoes(
    lote_id: int | None = Query(None, description="Filtra o histórico de um lote"),
    tipo: Literal["ENTRADA", "SAIDA"] | None = Query(None),
    busca: str | None = Query(None, description="Nome ou código do produto, ou código do lote"),
    de: date | None = Query(None, description="Data inicial (AAAA-MM-DD), inclusive"),
    ate: date | None = Query(None, description="Data final (AAAA-MM-DD), inclusive"),
    limite: int = Query(20, ge=1, le=100),
    deslocamento: int = Query(0, ge=0, description="Quantas movimentações pular (paginação)"),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Histórico de movimentações, da mais recente para a mais antiga, com filtros.

    As datas consideram dias inteiros no fuso de São Paulo.
    """
    return estoque.listar_movimentacoes(
        conexao, lote_id, tipo, busca, de, ate, limite=limite, deslocamento=deslocamento
    )


@app.get(
    "/api/indicadores", response_model=Indicadores, summary="Indicadores do estoque", tags=["Indicadores"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def indicadores(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Números gerais do estoque: unidades, lotes, alertas e saídas dos últimos 30 dias."""
    return estoque.indicadores(conexao)


@app.get(
    "/api/alertas/vencimento", response_model=AlertasVencimento, summary="Lotes vencidos e vencendo", tags=["Alertas"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def alertas_vencimento(
    dias: int = Query(90, ge=1, le=3650, description="Janela em dias a partir de hoje"),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Lotes já vencidos e lotes que vencem nos próximos `dias` dias (fuso de São Paulo)."""
    return estoque.alertas_vencimento(conexao, dias)


@app.get(
    "/api/alertas/estoque-minimo", response_model=list[ProdutoAbaixoDoMinimo], summary="Produtos abaixo do mínimo", tags=["Alertas"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def alertas_estoque_minimo(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Produtos cujo saldo somado em todos os locais está abaixo do estoque mínimo."""
    return estoque.alertas_estoque_minimo(conexao)


# Front-end (HTML/CSS/JS). Montado por último para não encobrir as rotas da API.
app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="front")
