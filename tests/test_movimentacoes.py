import pytest

# Lote 102 (DIP-B2404, FRACIONADOS) começa com 18 unidades.
LOTE = 102


def saldo(conexao, lote_id=LOTE):
    return conexao.execute("SELECT quantidade FROM lotes WHERE id = ?", (lote_id,)).fetchone()[0]


def total_movimentacoes(conexao):
    return conexao.execute("SELECT COUNT(*) FROM movimentacoes").fetchone()[0]


def movimentar(cliente, tipo, quantidade, lote_id=LOTE, **extra):
    return cliente.post(
        "/api/movimentacoes",
        json={"lote_id": lote_id, "tipo": tipo, "quantidade": quantidade, **extra},
    )


def test_saida_maior_que_o_saldo_e_recusada_e_saldo_nao_muda(cliente, conexao):
    antes = total_movimentacoes(conexao)

    resposta = movimentar(cliente, "SAIDA", 25)

    assert resposta.status_code == 409
    assert resposta.json() == {"erro": "Saldo insuficiente: disponível 18, solicitado 25."}
    assert saldo(conexao) == 18
    assert total_movimentacoes(conexao) == antes


def test_saida_desconta_e_gera_historico(cliente, conexao):
    resposta = movimentar(cliente, "SAIDA", 5, observacao="Pedido 123")

    assert resposta.status_code == 201
    corpo = resposta.json()
    assert corpo["tipo"] == "SAIDA"
    assert corpo["quantidade"] == 5
    assert corpo["observacao"] == "Pedido 123"
    assert corpo["saldo_atual_lote"] == 13
    assert saldo(conexao) == 13

    historico = cliente.get("/api/movimentacoes", params={"lote_id": LOTE}).json()["itens"]
    assert historico[0]["id"] == corpo["id"]  # mais recente primeiro


def test_entrada_soma_ao_saldo(cliente, conexao):
    resposta = movimentar(cliente, "ENTRADA", 7)

    assert resposta.status_code == 201
    assert saldo(conexao) == 25


def test_saida_do_saldo_exato_zera_o_lote(cliente, conexao):
    assert movimentar(cliente, "SAIDA", 18).status_code == 201
    assert saldo(conexao) == 0
    assert movimentar(cliente, "SAIDA", 1).status_code == 409


@pytest.mark.parametrize("quantidade", [0, -3, 2.5, "5", None])
def test_quantidade_invalida_e_recusada(cliente, conexao, quantidade):
    resposta = movimentar(cliente, "SAIDA", quantidade)

    assert resposta.status_code == 422
    assert resposta.json()["erro"] == "A quantidade deve ser um número inteiro maior que zero."
    assert saldo(conexao) == 18


def test_tipo_obrigatorio(cliente):
    resposta = cliente.post("/api/movimentacoes", json={"lote_id": LOTE, "quantidade": 1})

    assert resposta.status_code == 422
    assert resposta.json()["campos"] == {
        "tipo": "Informe o tipo da movimentação: ENTRADA ou SAIDA."
    }


def test_lote_inexistente_retorna_404(cliente):
    resposta = movimentar(cliente, "ENTRADA", 1, lote_id=999)

    assert resposta.status_code == 404
    assert resposta.json() == {"erro": "Lote 999 não encontrado."}


def test_json_invalido_retorna_400(cliente):
    resposta = cliente.post(
        "/api/movimentacoes", content="{quebrado", headers={"Content-Type": "application/json"}
    )
    assert resposta.status_code == 400


def test_historico_vem_do_mais_recente_ao_mais_antigo(cliente):
    datas = [m["data"] for m in cliente.get("/api/movimentacoes").json()["itens"]]
    assert datas == sorted(datas, reverse=True)
