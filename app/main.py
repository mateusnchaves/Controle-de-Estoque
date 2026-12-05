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


app = FastAPI(
    title="Controle de Estoque — Day Pharma",
    description="API para consultar estoque por produto, lote e local e registrar movimentações.",
    version="1.0.0",
    lifespan=ciclo_de_vida,
)
registrar_tratadores(app)

# Toda rota da API exige login, exceto o próprio login.
LOGADO = [Depends(usuario_atual)]
SEM_LOGIN = {401: {"model": Erro, "description": "Sem login, sessão expirada ou token inválido"}}


@app.post(
    "/api/auth/login",
    response_model=Sessao,
    tags=["Autenticação"],
    responses={401: {"model": Erro, "description": "Usuário ou senha incorretos"}},
)
def login(dados: Credenciais, conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Troca usuário e senha por um token válido por 8 horas.

    Use o token no cabeçalho `Authorization: Bearer <token>` (no /docs, botão **Authorize**).
    """
    usuario = autenticar(conexao, dados.login, dados.senha)
    if usuario is None:
        raise HTTPException(401, "Usuário ou senha incorretos.")
    return {"token": criar_token(usuario), "usuario": usuario}


@app.get("/api/auth/eu", response_model=Usuario, tags=["Autenticação"], responses=SEM_LOGIN)
def quem_sou_eu(usuario: dict = Depends(usuario_atual)):
    """Dados do usuário dono do token (usado pela tela para saber o papel)."""
    return usuario


@app.get(
    "/api/produtos", response_model=list[Produto], tags=["Estoque"],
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
    "/api/locais", response_model=list[str], tags=["Estoque"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def listar_locais(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Locais de estoque existentes, para montar o filtro."""
    return estoque.listar_locais(conexao)


@app.post(
    "/api/movimentacoes",
    response_model=Movimentacao,
    status_code=201,
    tags=["Movimentações"],
    responses={
        400: {"model": Erro, "description": "Requisição mal formada"},
        **SEM_LOGIN,
        403: {"model": Erro, "description": "Perfil de consulta não pode movimentar"},
        404: {"model": Erro, "description": "Lote não encontrado"},
        409: {"model": Erro, "description": "Saldo insuficiente para a saída"},
        422: {"model": Erro, "description": "Dados inválidos"},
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
    response_model=PaginaMovimentacoes,
    tags=["Movimentações"],
    dependencies=LOGADO,
    responses={400: {"model": Erro, "description": "Período inválido"}, **SEM_LOGIN},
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
    "/api/indicadores", response_model=Indicadores, tags=["Indicadores"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def indicadores(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Números gerais do estoque: unidades, lotes, alertas e saídas dos últimos 30 dias."""
    return estoque.indicadores(conexao)


@app.get(
    "/api/alertas/vencimento", response_model=AlertasVencimento, tags=["Alertas"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def alertas_vencimento(
    dias: int = Query(90, ge=1, le=3650, description="Janela em dias a partir de hoje"),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Lotes já vencidos e lotes que vencem nos próximos `dias` dias (fuso de São Paulo)."""
    return estoque.alertas_vencimento(conexao, dias)


@app.get(
    "/api/alertas/estoque-minimo", response_model=list[ProdutoAbaixoDoMinimo], tags=["Alertas"],
    dependencies=LOGADO, responses=SEM_LOGIN,
)
def alertas_estoque_minimo(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Produtos cujo saldo somado em todos os locais está abaixo do estoque mínimo."""
    return estoque.alertas_estoque_minimo(conexao)


# Front-end (HTML/CSS/JS). Montado por último para não encobrir as rotas da API.
app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="front")
