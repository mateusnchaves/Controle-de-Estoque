"""Modelos Pydantic: validam a entrada e documentam as respostas no /docs."""

from pydantic import BaseModel


class Lote(BaseModel):
    id: int
    lote: str
    validade: str
    local: str
    quantidade: int


class Produto(BaseModel):
    id: int
    codigo: str
    nome: str
    categoria: str
    estoque_minimo: int
    lotes: list[Lote]
