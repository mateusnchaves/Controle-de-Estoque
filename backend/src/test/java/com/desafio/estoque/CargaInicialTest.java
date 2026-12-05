package com.desafio.estoque;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(MySqlDeTeste.class)
class CargaInicialTest {

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void importaTodosOsDadosDoArquivo() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM produtos", Integer.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM lotes", Integer.class)).isEqualTo(7);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM movimentacoes", Integer.class)).isEqualTo(9);
    }

    @Test
    void historicoDeCadaLoteBateComAQuantidadeAtual() {
        List<Map<String, Object>> divergentes = jdbc.queryForList("""
                SELECT l.id, l.quantidade,
                       COALESCE(SUM(CASE m.tipo WHEN 'ENTRADA' THEN m.quantidade
                                                ELSE -m.quantidade END), 0) AS soma
                FROM lotes l
                LEFT JOIN movimentacoes m ON m.lote_id = l.id
                GROUP BY l.id, l.quantidade
                HAVING soma <> l.quantidade
                """);
        assertThat(divergentes).isEmpty();
    }

    @Test
    void bancoRecusaQuantidadeNegativa() {
        // o CHECK do banco é a última barreira contra saldo negativo
        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> jdbc.update("UPDATE lotes SET quantidade = -1 WHERE id = 101"))
            .hasMessageContaining("ck_lotes_quantidade");
    }
}
