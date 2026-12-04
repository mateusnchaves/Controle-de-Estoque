from datetime import date

from app.estoque import listar_produtos


def codigos_de_lote(produtos):
    return sorted(lote["lote"] for produto in produtos for lote in produto["lotes"])


def test_lista_todos_os_produtos_com_lotes(cliente):
    produtos = cliente.get("/api/produtos").json()
    assert len(produtos) == 6
    assert len(codigos_de_lote(produtos)) == 7


def test_busca_ignora_maiusculas_e_acentos(cliente):
    produtos = cliente.get("/api/produtos", params={"busca": "FISIOLOGICO"}).json()
    assert [p["codigo"] for p in produtos] == ["MED-006"]


def test_busca_por_codigo_do_produto_e_do_lote(cliente):
    por_codigo = cliente.get("/api/produtos", params={"busca": "med-004"}).json()
    assert [p["nome"] for p in por_codigo] == ["Losartana 50 mg"]

    por_lote = cliente.get("/api/produtos", params={"busca": "dip-b2404"}).json()
    assert codigos_de_lote(por_lote) == ["DIP-B2404"]


def test_filtro_por_local_combinado_com_busca(cliente):
    central = cliente.get("/api/produtos", params={"local": "CENTRAL"}).json()
    assert codigos_de_lote(central) == ["DIP-A2401", "LOS-D2405", "OME-B2403", "PAR-C2312"]

    dipirona_fracionados = cliente.get(
        "/api/produtos", params={"busca": "dipirona", "local": "FRACIONADOS"}
    ).json()
    assert codigos_de_lote(dipirona_fracionados) == ["DIP-B2404"]


def test_saldo_total_soma_todos_os_locais_mesmo_com_filtro(cliente):
    # Dipirona: 86 (CENTRAL) + 18 (FRACIONADOS)
    produtos = cliente.get(
        "/api/produtos", params={"busca": "MED-001", "local": "FRACIONADOS"}
    ).json()
    assert produtos[0]["saldo_total"] == 104
    assert codigos_de_lote(produtos) == ["DIP-B2404"]


def test_lote_informa_dias_para_vencer(conexao):
    produtos = listar_produtos(conexao, busca="PAR-C2312", data_base=date(2026, 12, 4))
    assert produtos[0]["lotes"][0]["dias_para_vencer"] == 42


def test_lista_locais(cliente):
    assert cliente.get("/api/locais").json() == [
        "CENTRAL", "CONTROLADOS", "FRACIONADOS", "VOLUMOSOS",
    ]
