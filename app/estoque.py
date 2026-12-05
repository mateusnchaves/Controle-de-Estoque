"""Regras de negócio e consultas do estoque. Funções simples que recebem a conexão."""

import sqlite3
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.database import agora_utc, sem_acento

FUSO = ZoneInfo("America/Sao_Paulo")
PRAZO_VENCIMENTO = 90  # dias; padrão dos alertas de vencimento


def hoje() -> date:
    """Data de hoje no fuso da operação (evita virar o dia às 21h por causa do UTC)."""
    return datetime.now(FUSO).date()


class LoteNaoEncontrado(Exception):
    def __init__(self, lote_id: int):
        super().__init__(f"Lote {lote_id} não encontrado.")


class PeriodoInvalido(Exception):
    def __init__(self):
        super().__init__("A data inicial deve ser anterior ou igual à data final.")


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
    usuario: str = "sistema",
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
            "INSERT INTO movimentacoes (lote_id, tipo, quantidade, data, observacao, usuario) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (lote_id, tipo, quantidade, agora_utc(), observacao.strip(), usuario),
        )
        movimentacao_id = cursor.lastrowid

    return buscar_movimentacao(conexao, movimentacao_id)


_SELECT_MOVIMENTACAO = """
    SELECT m.id, m.lote_id, l.lote, l.local, p.codigo AS produto_codigo,
           p.nome AS produto_nome, m.tipo, m.quantidade, m.data, m.observacao,
           m.usuario, l.quantidade AS saldo_atual_lote
    FROM movimentacoes m
    JOIN lotes l    ON l.id = m.lote_id
    JOIN produtos p ON p.id = l.produto_id
"""


def _inicio_do_dia_utc(dia: date) -> str:
    """00:00 do dia em São Paulo, convertido para UTC no formato gravado no banco."""
    inicio = datetime.combine(dia, time.min, tzinfo=FUSO).astimezone(timezone.utc)
    return inicio.strftime("%Y-%m-%dT%H:%M:%SZ")


def buscar_movimentacao(conexao: sqlite3.Connection, movimentacao_id: int) -> dict:
    linha = conexao.execute(_SELECT_MOVIMENTACAO + "WHERE m.id = ?", (movimentacao_id,)).fetchone()
    return dict(linha)


def listar_movimentacoes(
    conexao: sqlite3.Connection,
    lote_id: int | None = None,
    tipo: str | None = None,
    busca: str | None = None,
    data_inicio: date | None = None,
    data_fim: date | None = None,
    limite: int = 20,
    deslocamento: int = 0,
) -> dict:
    """Histórico do mais recente ao mais antigo, com filtros e paginação.

    O período considera dias inteiros no fuso de São Paulo: `data_fim` entra por completo.
    """
    if data_inicio and data_fim and data_inicio > data_fim:
        raise PeriodoInvalido()

    filtros = r"""
        WHERE (:lote_id IS NULL OR m.lote_id = :lote_id)
          AND (:tipo    IS NULL OR m.tipo = :tipo)
          AND (:busca   IS NULL
               OR sem_acento(p.nome)   LIKE :busca ESCAPE '\'
               OR sem_acento(p.codigo) LIKE :busca ESCAPE '\'
               OR sem_acento(l.lote)   LIKE :busca ESCAPE '\')
          AND (:de  IS NULL OR m.data >= :de)
          AND (:ate IS NULL OR m.data <  :ate)
    """
    parametros = {
        "lote_id": lote_id,
        "tipo": tipo,
        "busca": _padrao_like(busca) if busca else None,
        "de": _inicio_do_dia_utc(data_inicio) if data_inicio else None,
        "ate": _inicio_do_dia_utc(data_fim + timedelta(days=1)) if data_fim else None,
        "limite": limite,
        "deslocamento": deslocamento,
    }

    total = conexao.execute(
        "SELECT COUNT(*) FROM movimentacoes m "
        "JOIN lotes l ON l.id = m.lote_id JOIN produtos p ON p.id = l.produto_id" + filtros,
        parametros,
    ).fetchone()[0]
    linhas = conexao.execute(
        _SELECT_MOVIMENTACAO + filtros
        + "ORDER BY m.data DESC, m.id DESC LIMIT :limite OFFSET :deslocamento",
        parametros,
    ).fetchall()

    return {
        "itens": [dict(linha) for linha in linhas],
        "total": total,
        "limite": limite,
        "deslocamento": deslocamento,
    }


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


def indicadores(conexao: sqlite3.Connection, data_base: date | None = None) -> dict:
    """Números do painel: estoque, alertas e saídas dos últimos 30 dias."""
    data_base = data_base or hoje()
    estoque = conexao.execute(
        """
        SELECT COALESCE(SUM(quantidade), 0)                   AS unidades,
               COALESCE(SUM(CASE WHEN quantidade > 0 THEN 1 ELSE 0 END), 0) AS lotes_com_saldo,
               COUNT(DISTINCT local)                          AS locais
        FROM lotes
        """
    ).fetchone()
    saidas = conexao.execute(
        "SELECT COALESCE(SUM(quantidade), 0) FROM movimentacoes WHERE tipo = 'SAIDA' AND data >= ?",
        (_inicio_do_dia_utc(data_base - timedelta(days=30)),),
    ).fetchone()[0]
    vencimento = alertas_vencimento(conexao, PRAZO_VENCIMENTO, data_base)

    return {
        "unidades_em_estoque": estoque["unidades"],
        "produtos": conexao.execute("SELECT COUNT(*) FROM produtos").fetchone()[0],
        "lotes_com_saldo": estoque["lotes_com_saldo"],
        "locais": estoque["locais"],
        "lotes_vencidos": len(vencimento["vencidos"]),
        "lotes_vencendo": len(vencimento["a_vencer"]),
        "prazo_vencimento_dias": PRAZO_VENCIMENTO,
        "produtos_abaixo_do_minimo": len(alertas_estoque_minimo(conexao)),
        "saidas_ultimos_30_dias": saidas,
    }
