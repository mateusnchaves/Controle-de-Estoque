from datetime import timedelta

import pytest

from app.auth import criar_token
from tests.conftest import SENHAS

ROTAS_DE_LEITURA = [
    "/api/produtos",
    "/api/locais",
    "/api/movimentacoes",
    "/api/indicadores",
    "/api/alertas/vencimento",
    "/api/alertas/estoque-minimo",
    "/api/auth/eu",
]
SAIDA = {"lote_id": 102, "tipo": "SAIDA", "quantidade": 1}


def saldo_do_lote_102(conexao):
    return conexao.execute("SELECT quantidade FROM lotes WHERE id = 102").fetchone()[0]


@pytest.mark.parametrize("rota", ROTAS_DE_LEITURA)
def test_sem_login_toda_rota_da_api_responde_401(cliente_anonimo, rota):
    resposta = cliente_anonimo.get(rota)
    assert resposta.status_code == 401
    assert resposta.json() == {"erro": "Faça login para continuar."}


def test_sem_login_nao_movimenta(cliente_anonimo, conexao):
    assert cliente_anonimo.post("/api/movimentacoes", json=SAIDA).status_code == 401
    assert saldo_do_lote_102(conexao) == 18


def test_pagina_e_documentacao_continuam_publicas(cliente_anonimo):
    assert cliente_anonimo.get("/").status_code == 200
    assert cliente_anonimo.get("/docs").status_code == 200


def test_login_devolve_token_e_usuario(cliente_anonimo):
    resposta = cliente_anonimo.post(
        "/api/auth/login", json={"login": "consulta", "senha": SENHAS["consulta"]}
    )
    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["tipo"] == "bearer"
    assert corpo["usuario"] == {
        "login": "consulta", "nome": "Consulta de demonstração", "papel": "consulta",
    }


@pytest.mark.parametrize("login, senha", [("operador", "errada"), ("ninguem", "qualquer")])
def test_login_com_dados_errados_responde_401_sem_dizer_qual_errou(cliente_anonimo, login, senha):
    resposta = cliente_anonimo.post("/api/auth/login", json={"login": login, "senha": senha})
    assert resposta.status_code == 401
    assert resposta.json() == {"erro": "Usuário ou senha incorretos."}


def test_login_sem_senha_e_erro_de_validacao(cliente_anonimo):
    resposta = cliente_anonimo.post("/api/auth/login", json={"login": "operador", "senha": ""})
    assert resposta.status_code == 422
    assert resposta.json()["erro"] == "Informe a senha."


def test_consulta_le_mas_nao_movimenta(cliente_consulta, conexao):
    assert cliente_consulta.get("/api/produtos").status_code == 200

    resposta = cliente_consulta.post("/api/movimentacoes", json=SAIDA)

    assert resposta.status_code == 403
    assert "somente de consulta" in resposta.json()["erro"]
    assert saldo_do_lote_102(conexao) == 18


def test_operador_movimenta_e_fica_registrado_no_historico(cliente):
    resposta = cliente.post("/api/movimentacoes", json=SAIDA)

    assert resposta.status_code == 201
    assert resposta.json()["usuario"] == "operador"


def test_movimentacoes_da_carga_aparecem_como_carga_inicial(cliente):
    itens = cliente.get("/api/movimentacoes").json()["itens"]
    assert {m["usuario"] for m in itens} == {"carga inicial"}


def test_token_expirado_responde_401(cliente_anonimo):
    usuario = {"login": "operador", "nome": "Operador", "papel": "operador"}
    token = criar_token(usuario, validade=timedelta(seconds=-1))

    resposta = cliente_anonimo.get("/api/produtos", headers={"Authorization": f"Bearer {token}"})

    assert resposta.status_code == 401
    assert resposta.json() == {"erro": "Sua sessão expirou. Entre novamente."}


def test_token_adulterado_responde_401(cliente):
    token = cliente.headers["Authorization"].removeprefix("Bearer ")
    adulterado = token[:-4] + ("AAAA" if not token.endswith("AAAA") else "BBBB")

    resposta = cliente.get("/api/produtos", headers={"Authorization": f"Bearer {adulterado}"})

    assert resposta.status_code == 401
    assert resposta.json() == {"erro": "Sessão inválida. Entre novamente."}


def test_senha_nunca_e_gravada_em_texto(conexao):
    hashes = [linha[0] for linha in conexao.execute("SELECT senha_hash FROM usuarios")]
    assert len(hashes) == 2
    for senha_hash in hashes:
        assert senha_hash.startswith("scrypt$")
        assert all(senha not in senha_hash for senha in SENHAS.values())
