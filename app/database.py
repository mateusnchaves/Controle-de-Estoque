"""Conexão com o SQLite, criação das tabelas e carga inicial a partir de dados/."""

import json
import sqlite3
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from app.config import CAMINHO_BANCO, PASTA_DADOS

SCHEMA = """
CREATE TABLE IF NOT EXISTS produtos (
    id             INTEGER PRIMARY KEY,
    codigo         TEXT    NOT NULL UNIQUE,
    nome           TEXT    NOT NULL,
    categoria      TEXT    NOT NULL,
    estoque_minimo INTEGER NOT NULL CHECK (estoque_minimo >= 0)
);

CREATE TABLE IF NOT EXISTS lotes (
    id         INTEGER PRIMARY KEY,
    produto_id INTEGER NOT NULL REFERENCES produtos (id),
    lote       TEXT    NOT NULL,
    validade   TEXT    NOT NULL,              -- AAAA-MM-DD
    local      TEXT    NOT NULL,
    quantidade INTEGER NOT NULL CHECK (quantidade >= 0),
    UNIQUE (produto_id, lote, local)
);

CREATE TABLE IF NOT EXISTS movimentacoes (
    id         INTEGER PRIMARY KEY,
    lote_id    INTEGER NOT NULL REFERENCES lotes (id),
    tipo       TEXT    NOT NULL CHECK (tipo IN ('ENTRADA', 'SAIDA')),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    data       TEXT    NOT NULL,              -- ISO 8601 em UTC
    observacao TEXT    NOT NULL DEFAULT '',
    usuario    TEXT    NOT NULL DEFAULT 'carga inicial'  -- quem registrou
);

CREATE TABLE IF NOT EXISTS usuarios (
    id         INTEGER PRIMARY KEY,
    login      TEXT    NOT NULL UNIQUE,
    nome       TEXT    NOT NULL,
    papel      TEXT    NOT NULL CHECK (papel IN ('operador', 'consulta')),
    senha_hash TEXT    NOT NULL              -- scrypt; a senha nunca é gravada
);

CREATE INDEX IF NOT EXISTS idx_movimentacoes_lote ON movimentacoes (lote_id);
"""


def agora_utc() -> str:
    """Data/hora atual em UTC, no mesmo formato usado em dados/movimentacoes.json."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sem_acento(texto: str | None) -> str:
    """Minúsculas e sem acentos, para a busca ignorar 'Á' x 'a'."""
    if texto is None:
        return ""
    normalizado = unicodedata.normalize("NFD", texto)
    return "".join(c for c in normalizado if unicodedata.category(c) != "Mn").lower()


def conectar(caminho: str | Path | None = None) -> sqlite3.Connection:
    conexao = sqlite3.connect(caminho or CAMINHO_BANCO, check_same_thread=False)
    conexao.row_factory = sqlite3.Row
    conexao.execute("PRAGMA foreign_keys = ON")
    conexao.create_function("sem_acento", 1, sem_acento, deterministic=True)
    return conexao


def obter_conexao():
    """Dependência do FastAPI: uma conexão por requisição, fechada ao final."""
    conexao = conectar()
    try:
        yield conexao
    finally:
        conexao.close()


def _ler_json(nome: str, pasta: Path) -> list[dict]:
    with open(pasta / nome, encoding="utf-8") as arquivo:
        return json.load(arquivo)


def popular_se_vazio(conexao: sqlite3.Connection, pasta: Path = PASTA_DADOS) -> None:
    """Carga inicial. Só roda com o banco vazio, então reiniciar a API não duplica dados."""
    if conexao.execute("SELECT COUNT(*) FROM produtos").fetchone()[0] > 0:
        return

    produtos = _ler_json("produtos.json", pasta)
    lotes = _ler_json("lotes.json", pasta)
    movimentacoes = _ler_json("movimentacoes.json", pasta)

    with conexao:  # uma transação: ou carrega tudo, ou nada
        conexao.executemany(
            "INSERT INTO produtos (id, codigo, nome, categoria, estoque_minimo) "
            "VALUES (:id, :codigo, :nome, :categoria, :estoqueMinimo)",
            produtos,
        )
        conexao.executemany(
            "INSERT INTO lotes (id, produto_id, lote, validade, local, quantidade) "
            "VALUES (:id, :produtoId, :lote, :validade, :local, :quantidade)",
            lotes,
        )
        conexao.executemany(
            "INSERT INTO movimentacoes (id, lote_id, tipo, quantidade, data, observacao) "
            "VALUES (:id, :loteId, :tipo, :quantidade, :data, :observacao)",
            movimentacoes,
        )

        # Lotes sem histórico no arquivo ganham uma entrada "Saldo inicial",
        # para que a soma das movimentações de cada lote bata com a quantidade atual.
        lotes_com_historico = {m["loteId"] for m in movimentacoes}
        data_carga = agora_utc()
        conexao.executemany(
            "INSERT INTO movimentacoes (lote_id, tipo, quantidade, data, observacao) "
            "VALUES (?, 'ENTRADA', ?, ?, 'Saldo inicial')",
            [
                (lote["id"], lote["quantidade"], data_carga)
                for lote in lotes
                if lote["id"] not in lotes_com_historico and lote["quantidade"] > 0
            ],
        )


def _adicionar_coluna_usuario(conexao: sqlite3.Connection) -> None:
    """Migração simples para bancos criados antes do login existir."""
    colunas = {coluna["name"] for coluna in conexao.execute("PRAGMA table_info(movimentacoes)")}
    if "usuario" not in colunas:
        conexao.execute(
            "ALTER TABLE movimentacoes ADD COLUMN usuario TEXT NOT NULL DEFAULT 'carga inicial'"
        )


def iniciar_banco(caminho: str | Path | None = None) -> None:
    """Cria as tabelas, faz a carga inicial (se o banco estiver vazio) e os usuários de demonstração."""
    from app.auth import criar_usuarios_demo  # import aqui para evitar import circular
    Path(caminho or CAMINHO_BANCO).parent.mkdir(parents=True, exist_ok=True)
    conexao = conectar(caminho)
    try:
        conexao.executescript(SCHEMA)
        _adicionar_coluna_usuario(conexao)
        popular_se_vazio(conexao)
        criar_usuarios_demo(conexao)
    finally:
        conexao.close()
