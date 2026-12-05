from datetime import date

from app.estoque import indicadores


def ids(resposta):
    return [m["id"] for m in resposta.json()["itens"]]


# Movimentações do arquivo (data em UTC -> horário de São Paulo):
# 1001 ENTRADA DIP-A2401 20/11 13:30Z (10:30)   1002 SAIDA DIP-A2401 22/11 15:10Z (12:10)
# 1003 ENTRADA PAR-C2312 21/11 10:00Z (07:00)   1004 SAIDA PAR-C2312 25/11 17:42Z (14:42)


def test_filtra_por_tipo(cliente):
    resposta = cliente.get("/api/movimentacoes", params={"tipo": "SAIDA"})
    assert ids(resposta) == [1004, 1002]
    assert resposta.json()["total"] == 2


def test_filtra_por_produto_ou_lote(cliente):
    por_produto = cliente.get("/api/movimentacoes", params={"busca": "paracetamol"})
    assert ids(por_produto) == [1004, 1003]

    por_lote = cliente.get("/api/movimentacoes", params={"busca": "dip-a2401"})
    assert ids(por_lote) == [1002, 1001]


def test_filtra_por_periodo_com_dias_inteiros(cliente):
    resposta = cliente.get("/api/movimentacoes", params={"de": "2026-11-21", "ate": "2026-11-22"})
    assert ids(resposta) == [1002, 1003]


def test_periodo_usa_o_fuso_de_sao_paulo(cliente, conexao):
    # 23/11 01:00 em UTC ainda é 22/11 às 22:00 em São Paulo
    with conexao:
        conexao.execute(
            "INSERT INTO movimentacoes (id, lote_id, tipo, quantidade, data, observacao) "
            "VALUES (2000, 102, 'SAIDA', 1, '2026-11-23T01:00:00Z', 'noite')"
        )
    resposta = cliente.get("/api/movimentacoes", params={"de": "2026-11-22", "ate": "2026-11-22"})
    assert ids(resposta) == [2000, 1002]


def test_periodo_invertido_retorna_400(cliente):
    resposta = cliente.get("/api/movimentacoes", params={"de": "2026-11-30", "ate": "2026-11-01"})
    assert resposta.status_code == 400
    assert resposta.json() == {"erro": "A data inicial deve ser anterior ou igual à data final."}


def test_data_em_formato_errado_retorna_422(cliente):
    resposta = cliente.get("/api/movimentacoes", params={"de": "30/11/2026"})
    assert resposta.status_code == 422
    assert resposta.json()["erro"] == "Informe a data inicial no formato AAAA-MM-DD."


def test_paginacao(cliente):
    primeira = cliente.get("/api/movimentacoes", params={"limite": 4}).json()
    ultima = cliente.get("/api/movimentacoes", params={"limite": 4, "deslocamento": 8}).json()

    assert primeira["total"] == 9  # 4 do arquivo + 5 de saldo inicial
    assert len(primeira["itens"]) == 4
    assert [m["id"] for m in ultima["itens"]] == [1001]  # a mais antiga


def test_indicadores_com_dados_iniciais(conexao):
    assert indicadores(conexao, data_base=date(2026, 12, 4)) == {
        "unidades_em_estoque": 86 + 18 + 29 + 42 + 64 + 22 + 15,
        "produtos": 6,
        "lotes_com_saldo": 7,
        "locais": 4,
        "lotes_vencidos": 0,
        "lotes_vencendo": 2,
        "prazo_vencimento_dias": 90,
        "produtos_abaixo_do_minimo": 3,
        "saidas_ultimos_30_dias": 14 + 6,
    }


def test_indicadores_endpoint(cliente):
    resposta = cliente.get("/api/indicadores")
    assert resposta.status_code == 200
    assert resposta.json()["unidades_em_estoque"] == 276
