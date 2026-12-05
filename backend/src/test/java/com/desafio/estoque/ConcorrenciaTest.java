package com.desafio.estoque;

import static org.assertj.core.api.Assertions.assertThat;

import com.desafio.estoque.domain.TipoMovimentacao;
import com.desafio.estoque.dto.NovaMovimentacao;
import com.desafio.estoque.exception.SaldoInsuficienteException;
import com.desafio.estoque.service.MovimentacaoService;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/**
 * Prova que a regra de saldo vale com acessos simultâneos. Sem a transação de teste
 * (cada saída faz commit de verdade), por isso desfaz as mudanças no fim.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({MySqlDeTeste.class, RelogioFixo.class})
class ConcorrenciaTest {

    static final long LOTE = 102; // começa com 18 unidades

    @Autowired
    MovimentacaoService movimentacoes;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void vinteSaidasSimultaneasDeUmaUnidadeNumLoteComDezoito() throws Exception {
        int tentativas = 20;
        ExecutorService threads = Executors.newFixedThreadPool(tentativas);
        CountDownLatch largada = new CountDownLatch(1);
        List<Future<Boolean>> resultados = new ArrayList<>();

        for (int i = 0; i < tentativas; i++) {
            Callable<Boolean> saida = () -> {
                largada.await(); // todas começam juntas
                try {
                    movimentacoes.registrar(
                            new NovaMovimentacao(LOTE, TipoMovimentacao.SAIDA, 1, "concorrência"), "teste");
                    return true;
                } catch (SaldoInsuficienteException recusada) {
                    return false;
                }
            };
            resultados.add(threads.submit(saida));
        }
        largada.countDown();

        int aceitas = 0;
        for (Future<Boolean> resultado : resultados) {
            if (resultado.get()) {
                aceitas++;
            }
        }
        threads.shutdown();

        assertThat(aceitas).isEqualTo(18);
        assertThat(jdbc.queryForObject("SELECT quantidade FROM lotes WHERE id = ?", Integer.class, LOTE))
                .isZero();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM movimentacoes WHERE observacao = 'concorrência'", Integer.class))
                .isEqualTo(18);
    }

    @AfterEach
    void desfazerMudancas() {
        jdbc.update("DELETE FROM movimentacoes WHERE observacao = 'concorrência'");
        jdbc.update("UPDATE lotes SET quantidade = 18 WHERE id = ?", LOTE);
    }
}
