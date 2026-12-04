"""Aplicação FastAPI: API em /api, documentação em /docs."""

import sqlite3
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Query

from app import estoque
from app.database import iniciar_banco, obter_conexao
from app.schemas import Produto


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
