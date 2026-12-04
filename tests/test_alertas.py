from datetime import date

from app.estoque import alertas_vencimento


def lotes(itens):
    return [item["lote"] for item in itens]


def test_vencimento_em_90_dias_com_dados_iniciais(conexao):
    # Data fixa para o teste não depender do dia em que roda.
    alertas = alertas_vencimento(conexao, dias=90, data_base=date(2026, 12, 4))

    assert alertas["vencidos"] == []
    assert lotes(alertas["a_vencer"]) == ["PAR-C2312", "AMX-A2402"]  # ordem de validade
    assert alertas["a_vencer"][0]["dias_para_vencer"] == 42


def test_lotes_vencidos_aparecem_separados(conexao):
    alertas = alertas_vencimento(conexao, dias=90, data_base=date(2027, 2, 1))

    assert lotes(alertas["vencidos"]) == ["PAR-C2312"]
    assert alertas["vencidos"][0]["dias_para_vencer"] == -17
    assert lotes(alertas["a_vencer"]) == ["AMX-A2402", "DIP-A2401"]


def test_lote_que_vence_hoje_ainda_nao_esta_vencido(conexao):
    alertas = alertas_vencimento(conexao, dias=1, data_base=date(2027, 1, 15))

    assert lotes(alertas["vencidos"]) == []
    assert lotes(alertas["a_vencer"]) == ["PAR-C2312"]


def test_lote_zerado_nao_gera_alerta_de_vencimento(cliente, conexao):
    cliente.post("/api/movimentacoes", json={"lote_id": 103, "tipo": "SAIDA", "quantidade": 29})

    alertas = alertas_vencimento(conexao, dias=90, data_base=date(2026, 12, 4))
    assert lotes(alertas["a_vencer"]) == ["AMX-A2402"]


def test_endpoint_de_vencimento_valida_os_dias(cliente):
    assert cliente.get("/api/alertas/vencimento").status_code == 200

    resposta = cliente.get("/api/alertas/vencimento", params={"dias": 0})
    assert resposta.status_code == 422
    assert "dias" in resposta.json()["erro"]


def test_estoque_minimo_soma_lotes_de_todos_os_locais(cliente):
    abaixo = cliente.get("/api/alertas/estoque-minimo").json()

    assert [(p["nome"], p["saldo_total"], p["estoque_minimo"], p["falta"]) for p in abaixo] == [
        ("Omeprazol 20 mg", 22, 30, 8),
        ("Paracetamol 750 mg", 29, 35, 6),
        ("Soro fisiológico 500 ml", 15, 20, 5),
    ]
    # Dipirona tem 86 (CENTRAL) + 18 (FRACIONADOS) = 104 >= 40, então não aparece.
    assert "MED-001" not in [p["codigo"] for p in abaixo]


def test_saida_pode_colocar_produto_abaixo_do_minimo(cliente):
    # Losartana: 64 em estoque, mínimo 30.
    cliente.post("/api/movimentacoes", json={"lote_id": 105, "tipo": "SAIDA", "quantidade": 40})

    abaixo = {p["codigo"]: p for p in cliente.get("/api/alertas/estoque-minimo").json()}
    assert abaixo["MED-004"]["falta"] == 6
