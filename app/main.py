"""Aplicação FastAPI: API em /api, documentação em /docs."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.database import iniciar_banco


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
