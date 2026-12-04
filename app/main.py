"""Aplicação FastAPI: API em /api, documentação em /docs."""

import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Query
from fastapi.staticfiles import StaticFiles

from app import estoque
from app.database import iniciar_banco, obter_conexao
from app.erros import registrar_tratadores
from app.schemas import (
    AlertasVencimento,
    Erro,
    Movimentacao,
    NovaMovimentacao,
    Produto,
    ProdutoAbaixoDoMinimo,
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


@app.get("/api/produtos", response_model=list[Produto], tags=["Estoque"])
def listar_produtos(
    busca: str | None = Query(None, description="Nome, código do produto ou código do lote"),
    local: str | None = Query(None, description="Ex.: CENTRAL, FRACIONADOS"),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Lista os produtos com seus lotes, com busca e filtro por local."""
    return estoque.listar_produtos(conexao, busca, local)


@app.get("/api/locais", response_model=list[str], tags=["Estoque"])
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
        404: {"model": Erro, "description": "Lote não encontrado"},
        409: {"model": Erro, "description": "Saldo insuficiente para a saída"},
        422: {"model": Erro, "description": "Dados inválidos"},
    },
)
def registrar_movimentacao(
    dados: NovaMovimentacao, conexao: sqlite3.Connection = Depends(obter_conexao)
):
    """Registra uma entrada ou saída. Uma saída nunca deixa o saldo do lote negativo."""
    return estoque.registrar_movimentacao(
        conexao, dados.lote_id, dados.tipo, dados.quantidade, dados.observacao
    )


@app.get("/api/movimentacoes", response_model=list[Movimentacao], tags=["Movimentações"])
def listar_movimentacoes(
    lote_id: int | None = Query(None, description="Filtra o histórico de um lote"),
    limite: int = Query(100, ge=1, le=500),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Histórico de movimentações, da mais recente para a mais antiga."""
    return estoque.listar_movimentacoes(conexao, lote_id=lote_id, limite=limite)


@app.get("/api/alertas/vencimento", response_model=AlertasVencimento, tags=["Alertas"])
def alertas_vencimento(
    dias: int = Query(90, ge=1, le=3650, description="Janela em dias a partir de hoje"),
    conexao: sqlite3.Connection = Depends(obter_conexao),
):
    """Lotes já vencidos e lotes que vencem nos próximos `dias` dias (fuso de São Paulo)."""
    return estoque.alertas_vencimento(conexao, dias)


@app.get(
    "/api/alertas/estoque-minimo", response_model=list[ProdutoAbaixoDoMinimo], tags=["Alertas"]
)
def alertas_estoque_minimo(conexao: sqlite3.Connection = Depends(obter_conexao)):
    """Produtos cujo saldo somado em todos os locais está abaixo do estoque mínimo."""
    return estoque.alertas_estoque_minimo(conexao)


# Front-end (HTML/CSS/JS). Montado por último para não encobrir as rotas da API.
app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="front")
