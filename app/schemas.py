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
    model_config = {"json_schema_extra": {"examples": [{
        "id": 1010, "lote_id": 102, "lote": "DIP-B2404", "local": "FRACIONADOS",
        "produto_codigo": "MED-001", "produto_nome": "Dipirona 500 mg", "tipo": "SAIDA",
        "quantidade": 5, "data": "2026-12-04T14:30:00Z", "observacao": "Separação de pedido",
        "usuario": "operador", "saldo_atual_lote": 13,
    }]}}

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
    usuario: str  # login de quem registrou ("carga inicial" para os dados do arquivo)
    saldo_atual_lote: int


class PaginaMovimentacoes(BaseModel):
    itens: list[Movimentacao]
    total: int  # total de movimentações que atendem aos filtros
    limite: int
    deslocamento: int


class Indicadores(BaseModel):
    unidades_em_estoque: int
    produtos: int
    lotes_com_saldo: int
    locais: int
    lotes_vencidos: int
    lotes_vencendo: int
    prazo_vencimento_dias: int
    produtos_abaixo_do_minimo: int
    saidas_ultimos_30_dias: int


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


class Credenciais(BaseModel):
    login: str = Field(min_length=1, examples=["operador"])
    senha: str = Field(min_length=1, examples=["sua-senha"])


class Usuario(BaseModel):
    login: str
    nome: str
    papel: Literal["operador", "consulta"]


class Sessao(BaseModel):
    model_config = {"json_schema_extra": {"examples": [{
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "tipo": "bearer",
        "usuario": {"login": "operador", "nome": "Operador de demonstração", "papel": "operador"},
    }]}}

    token: str
    tipo: str = "bearer"
    usuario: Usuario


class Erro(BaseModel):
    erro: str
    campos: dict[str, str] | None = None
