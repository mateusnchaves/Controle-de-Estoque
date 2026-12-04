from app.database import iniciar_banco


def test_carga_inicial_importa_todos_os_dados(conexao):
    assert conexao.execute("SELECT COUNT(*) FROM produtos").fetchone()[0] == 6
    assert conexao.execute("SELECT COUNT(*) FROM lotes").fetchone()[0] == 7


def test_historico_de_cada_lote_bate_com_a_quantidade_atual(conexao):
    divergentes = conexao.execute(
        """
        SELECT l.id, l.quantidade,
               COALESCE(SUM(CASE m.tipo WHEN 'ENTRADA' THEN m.quantidade
                                        ELSE -m.quantidade END), 0) AS soma
        FROM lotes l
        LEFT JOIN movimentacoes m ON m.lote_id = l.id
        GROUP BY l.id
        HAVING soma != l.quantidade
        """
    ).fetchall()
    assert divergentes == []


def test_carga_nao_duplica_ao_reiniciar(caminho_banco, conexao):
    iniciar_banco(caminho_banco)
    assert conexao.execute("SELECT COUNT(*) FROM produtos").fetchone()[0] == 6
    assert conexao.execute("SELECT COUNT(*) FROM movimentacoes").fetchone()[0] == 9
