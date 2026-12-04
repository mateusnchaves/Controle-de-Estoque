"""Modelos Pydantic: validam a entrada e documentam as respostas no /docs."""

from typing import Literal

from pydantic import BaseModel, Field


class Lote(BaseModel):
    id: int
    lote: str
    validade: str
    local: str
    quantidade: int
    dias_para_vencer: int  # negativo = já vencido


class Produto(BaseModel):
    id: int
    codigo: str
    nome: str
    categoria: str
    estoque_minimo: int
    saldo_total: int  # soma dos lotes em todos os locais
    lotes: list[Lote]


class NovaMovimentacao(BaseModel):
    # strict=True: recusa "5" (texto) e 2.5 (decimal); aceita só inteiros de verdade.
    lote_id: int = Field(strict=True, gt=0, examples=[102])
    tipo: Literal["ENTRADA", "SAIDA"]
    quantidade: int = Field(strict=True, gt=0, examples=[5])
    observacao: str = Field("", max_length=200, examples=["Separação de pedido"])


class Movimentacao(BaseModel):
    id: int
    lote_id: int
    lote: str
    local: str
    produto_codigo: str
    produto_nome: str
    tipo: str
    quantidade: int
    data: str
    observacao: str
    saldo_atual_lote: int


class LoteVencendo(BaseModel):
    id: int
    lote: str
    validade: str
    local: str
    quantidade: int
    produto_codigo: str
    produto_nome: str
    dias_para_vencer: int  # negativo = já vencido


class AlertasVencimento(BaseModel):
    data_base: str
    dias: int
    vencidos: list[LoteVencendo]
    a_vencer: list[LoteVencendo]


class ProdutoAbaixoDoMinimo(BaseModel):
    id: int
    codigo: str
    nome: str
    estoque_minimo: int
    saldo_total: int
    falta: int


class Erro(BaseModel):
    erro: str
    campos: dict[str, str] | None = None
