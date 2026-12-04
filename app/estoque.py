"""Regras de negócio e consultas do estoque. Funções simples que recebem a conexão."""

import sqlite3
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.database import agora_utc, sem_acento

FUSO = ZoneInfo("America/Sao_Paulo")


def hoje() -> date:
    """Data de hoje no fuso da operação (evita virar o dia às 21h por causa do UTC)."""
    return datetime.now(FUSO).date()


class LoteNaoEncontrado(Exception):
    def __init__(self, lote_id: int):
        super().__init__(f"Lote {lote_id} não encontrado.")


class SaldoInsuficiente(Exception):
    def __init__(self, disponivel: int, solicitado: int):
        super().__init__(
            f"Saldo insuficiente: disponível {disponivel}, solicitado {solicitado}."
        )


def _padrao_like(texto: str) -> str:
    """Transforma a busca em padrão LIKE, escapando % e _ digitados pelo usuário."""
    texto = sem_acento(texto).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{texto}%"


def listar_produtos(
    conexao: sqlite3.Connection,
    busca: str | None = None,
    local: str | None = None,
    data_base: date | None = None,
) -> list[dict]:
    """Produtos com seus lotes. A busca olha nome, código do produto e código do lote.

    `saldo_total` soma os lotes de todos os locais, mesmo quando há filtro por local,
    porque é ele que se compara com o estoque mínimo.
    """
    data_base = data_base or hoje()
    linhas = conexao.execute(
        r"""
        SELECT p.id, p.codigo, p.nome, p.categoria, p.estoque_minimo,
               (SELECT COALESCE(SUM(quantidade), 0) FROM lotes WHERE produto_id = p.id)
                   AS saldo_total,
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
                "saldo_total": linha["saldo_total"],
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
                    "dias_para_vencer": _dias_para_vencer(linha["validade"], data_base),
                }
            )
    return list(produtos.values())


def _dias_para_vencer(validade: str, data_base: date) -> int:
    """Negativo = já vencido; 0 = vence hoje."""
    return (date.fromisoformat(validade) - data_base).days


def listar_locais(conexao: sqlite3.Connection) -> list[str]:
    linhas = conexao.execute("SELECT DISTINCT local FROM lotes ORDER BY local").fetchall()
    return [linha["local"] for linha in linhas]


def registrar_movimentacao(
    conexao: sqlite3.Connection,
    lote_id: int,
    tipo: str,
    quantidade: int,
    observacao: str = "",
) -> dict:
    """Registra uma entrada ou saída e atualiza o saldo do lote na mesma transação.

    A saída usa um UPDATE condicional (`quantidade >= ?`): o banco só desconta se houver
    saldo, numa única operação atômica. Se nenhuma linha mudar, nada é gravado.
    """
    with conexao:  # commit no final; rollback se der erro
        if tipo == "ENTRADA":
            cursor = conexao.execute(
                "UPDATE lotes SET quantidade = quantidade + ? WHERE id = ?",
                (quantidade, lote_id),
            )
        else:
            cursor = conexao.execute(
                "UPDATE lotes SET quantidade = quantidade - ? WHERE id = ? AND quantidade >= ?",
                (quantidade, lote_id, quantidade),
            )

        if cursor.rowcount == 0:
            lote = conexao.execute(
                "SELECT quantidade FROM lotes WHERE id = ?", (lote_id,)
            ).fetchone()
            if lote is None:
                raise LoteNaoEncontrado(lote_id)
            raise SaldoInsuficiente(disponivel=lote["quantidade"], solicitado=quantidade)

        cursor = conexao.execute(
            "INSERT INTO movimentacoes (lote_id, tipo, quantidade, data, observacao) "
            "VALUES (?, ?, ?, ?, ?)",
            (lote_id, tipo, quantidade, agora_utc(), observacao.strip()),
        )
        movimentacao_id = cursor.lastrowid

    return listar_movimentacoes(conexao, movimentacao_id=movimentacao_id)[0]


def listar_movimentacoes(
    conexao: sqlite3.Connection,
    lote_id: int | None = None,
    movimentacao_id: int | None = None,
    limite: int = 100,
) -> list[dict]:
    """Histórico do mais recente ao mais antigo, com dados do lote e do produto."""
    linhas = conexao.execute(
        """
        SELECT m.id, m.lote_id, l.lote, l.local, p.codigo AS produto_codigo,
               p.nome AS produto_nome, m.tipo, m.quantidade, m.data, m.observacao,
               l.quantidade AS saldo_atual_lote
        FROM movimentacoes m
        JOIN lotes l    ON l.id = m.lote_id
        JOIN produtos p ON p.id = l.produto_id
        WHERE (:lote_id IS NULL OR m.lote_id = :lote_id)
          AND (:mov_id  IS NULL OR m.id = :mov_id)
        ORDER BY m.data DESC, m.id DESC
        LIMIT :limite
        """,
        {"lote_id": lote_id, "mov_id": movimentacao_id, "limite": limite},
    ).fetchall()
    return [dict(linha) for linha in linhas]


def alertas_vencimento(
    conexao: sqlite3.Connection, dias: int = 90, data_base: date | None = None
) -> dict:
    """Lotes com saldo que já venceram ou vencem em até `dias` dias, por validade.

    Um lote que vence hoje ainda não está vencido (pode ser usado até o fim do dia).
    """
    data_base = data_base or hoje()
    limite = data_base + timedelta(days=dias)

    linhas = conexao.execute(
        """
        SELECT l.id, l.lote, l.validade, l.local, l.quantidade,
               p.codigo AS produto_codigo, p.nome AS produto_nome
        FROM lotes l
        JOIN produtos p ON p.id = l.produto_id
        WHERE l.quantidade > 0 AND l.validade <= ?
        ORDER BY l.validade, p.nome
        """,
        (limite.isoformat(),),
    ).fetchall()

    vencidos, a_vencer = [], []
    for linha in linhas:
        item = dict(linha)
        item["dias_para_vencer"] = _dias_para_vencer(item["validade"], data_base)
        (vencidos if item["dias_para_vencer"] < 0 else a_vencer).append(item)

    return {
        "data_base": data_base.isoformat(),
        "dias": dias,
        "vencidos": vencidos,
        "a_vencer": a_vencer,
    }


def alertas_estoque_minimo(conexao: sqlite3.Connection) -> list[dict]:
    """Produtos cujo saldo total (soma dos lotes em todos os locais) está abaixo do mínimo."""
    linhas = conexao.execute(
        """
        SELECT p.id, p.codigo, p.nome, p.estoque_minimo,
               COALESCE(SUM(l.quantidade), 0)                    AS saldo_total,
               p.estoque_minimo - COALESCE(SUM(l.quantidade), 0) AS falta
        FROM produtos p
        LEFT JOIN lotes l ON l.produto_id = p.id
        GROUP BY p.id
        HAVING saldo_total < p.estoque_minimo
        ORDER BY falta DESC, p.nome
        """
    ).fetchall()
    return [dict(linha) for linha in linhas]
