"""Regras de negócio e consultas do estoque. Funções simples que recebem a conexão."""

import sqlite3

from app.database import sem_acento


def _padrao_like(texto: str) -> str:
    """Transforma a busca em padrão LIKE, escapando % e _ digitados pelo usuário."""
    texto = sem_acento(texto).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{texto}%"


def listar_produtos(
    conexao: sqlite3.Connection, busca: str | None = None, local: str | None = None
) -> list[dict]:
    """Produtos com seus lotes. A busca olha nome, código do produto e código do lote."""
    linhas = conexao.execute(
        r"""
        SELECT p.id, p.codigo, p.nome, p.categoria, p.estoque_minimo,
               l.id AS lote_id, l.lote, l.validade, l.local, l.quantidade
        FROM produtos p
        LEFT JOIN lotes l ON l.produto_id = p.id
        WHERE (:busca IS NULL
               OR sem_acento(p.nome)   LIKE :busca ESCAPE '\'
               OR sem_acento(p.codigo) LIKE :busca ESCAPE '\'
               OR sem_acento(l.lote)   LIKE :busca ESCAPE '\')
          AND (:local IS NULL OR l.local = :local)
        ORDER BY p.nome, l.validade
        """,
        {"busca": _padrao_like(busca) if busca else None, "local": local or None},
    ).fetchall()

    # Agrupa as linhas (uma por lote) em produtos com lista de lotes.
    produtos: dict[int, dict] = {}
    for linha in linhas:
        produto = produtos.setdefault(
            linha["id"],
            {
                "id": linha["id"],
                "codigo": linha["codigo"],
                "nome": linha["nome"],
                "categoria": linha["categoria"],
                "estoque_minimo": linha["estoque_minimo"],
                "lotes": [],
            },
        )
        if linha["lote_id"] is not None:
            produto["lotes"].append(
                {
                    "id": linha["lote_id"],
                    "lote": linha["lote"],
                    "validade": linha["validade"],
                    "local": linha["local"],
                    "quantidade": linha["quantidade"],
                }
            )
    return list(produtos.values())


def listar_locais(conexao: sqlite3.Connection) -> list[str]:
    linhas = conexao.execute("SELECT DISTINCT local FROM lotes ORDER BY local").fetchall()
    return [linha["local"] for linha in linhas]
