package com.desafio.estoque;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

class MovimentacaoTest extends TesteDeIntegracao {

    /** DIP-B2404 (FRACIONADOS) começa com 18 unidades. */
    static final long LOTE = 102;

    ResultActions movimentar(String json) throws Exception {
        return mvc.perform(post("/api/movimentacoes").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    ResultActions movimentar(String tipo, Object quantidade) throws Exception {
        return movimentar("""
                {"loteId": %d, "tipo": "%s", "quantidade": %s, "observacao": "Pedido 123"}"""
                .formatted(LOTE, tipo, quantidade));
    }

    int totalDeMovimentacoes() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM movimentacoes", Integer.class);
    }

    @Test
    void saidaMaiorQueOSaldoERecusadaEOSaldoNaoMuda() throws Exception {
        int antes = totalDeMovimentacoes();

        movimentar("SAIDA", 25)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.erro").value("Saldo insuficiente: disponível 18, solicitado 25."));

        assertThat(saldoDoLote(LOTE)).isEqualTo(18);
        assertThat(totalDeMovimentacoes()).isEqualTo(antes);
    }

    @Test
    void saidaDescontaEGeraHistoricoComOSaldoAtual() throws Exception {
        movimentar("SAIDA", 5)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("SAIDA"))
                .andExpect(jsonPath("$.quantidade").value(5))
                .andExpect(jsonPath("$.observacao").value("Pedido 123"))
                .andExpect(jsonPath("$.saldoAtualLote").value(13))
                .andExpect(jsonPath("$.dataHora").value("2026-12-04T15:00:00Z"));

        assertThat(saldoDoLote(LOTE)).isEqualTo(13);
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM movimentacoes WHERE lote_id = ? AND observacao = 'Pedido 123'",
                Integer.class, LOTE)).isEqualTo(1);
    }

    @Test
    void entradaSomaAoSaldo() throws Exception {
        movimentar("ENTRADA", 7).andExpect(status().isCreated());
        assertThat(saldoDoLote(LOTE)).isEqualTo(25);
    }

    @Test
    void saidaDoSaldoExatoZeraOLote() throws Exception {
        movimentar("SAIDA", 18).andExpect(status().isCreated());
        assertThat(saldoDoLote(LOTE)).isZero();
        movimentar("SAIDA", 1).andExpect(status().isConflict());
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-3", "2.5", "\"5\"", "null"})
    void quantidadeInvalidaERecusada(String quantidade) throws Exception {
        movimentar("SAIDA", quantidade)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.erro").value("A quantidade deve ser um número inteiro maior que zero."));
        assertThat(saldoDoLote(LOTE)).isEqualTo(18);
    }

    @Test
    void tipoEObrigatorio() throws Exception {
        movimentar("""
                {"loteId": 102, "quantidade": 1}""")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.campos.tipo").value("Informe o tipo da movimentação: ENTRADA ou SAIDA."));
    }

    @Test
    void tipoDesconhecidoERecusado() throws Exception {
        movimentar("TRANSFERENCIA", 1)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.campos.tipo").exists());
    }

    @Test
    void loteInexistenteRetorna404() throws Exception {
        movimentar("""
                {"loteId": 999, "tipo": "ENTRADA", "quantidade": 1}""")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.erro").value("Lote 999 não encontrado."));
    }

    @Test
    void jsonQuebradoRetorna400() throws Exception {
        movimentar("{quebrado")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erro").value("O corpo da requisição não é um JSON válido."));
    }

    @Test
    void observacaoMuitoLongaERecusada() throws Exception {
        movimentar("""
                {"loteId": 102, "tipo": "ENTRADA", "quantidade": 1, "observacao": "%s"}"""
                .formatted("x".repeat(201)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.campos.observacao").exists());
    }
}
