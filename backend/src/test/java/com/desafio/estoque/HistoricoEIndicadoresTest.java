package com.desafio.estoque;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

/**
 * Movimentações do arquivo (UTC -> horário de São Paulo):
 * 1001 ENTRADA DIP-A2401 20/11 13:30Z (10:30)   1002 SAIDA DIP-A2401 22/11 15:10Z (12:10)
 * 1003 ENTRADA PAR-C2312 21/11 10:00Z (07:00)   1004 SAIDA PAR-C2312 25/11 17:42Z (14:42)
 * Mais 5 "Saldo inicial" em 20/11 00:00Z (19/11 21:00 em São Paulo).
 */
class HistoricoEIndicadoresTest extends TesteDeIntegracao {

    @Test
    void historicoVemDoMaisRecenteParaOMaisAntigo() throws Exception {
        mvc.perform(get("/api/movimentacoes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(9))
                .andExpect(jsonPath("$.itens[0].id").value(1004))
                .andExpect(jsonPath("$.itens[0].produtoNome").value("Paracetamol 750 mg"))
                .andExpect(jsonPath("$.itens[0].usuario").value("carga inicial"));
    }

    @Test
    void filtraPorTipo() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("tipo", "SAIDA"))
                .andExpect(jsonPath("$.itens[*].id", contains(1004, 1002)))
                .andExpect(jsonPath("$.total").value(2));
    }

    @Test
    void filtraPorProdutoOuLote() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("busca", "paracetamol"))
                .andExpect(jsonPath("$.itens[*].id", contains(1004, 1003)));
        mvc.perform(get("/api/movimentacoes").param("busca", "dip-a2401"))
                .andExpect(jsonPath("$.itens[*].id", contains(1002, 1001)));
    }

    @Test
    void filtraPorPeriodoComDiasInteiros() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("de", "2026-11-21").param("ate", "2026-11-22"))
                .andExpect(jsonPath("$.itens[*].id", contains(1002, 1003)));
    }

    @Test
    void periodoUsaOFusoDeSaoPaulo() throws Exception {
        // 23/11 01:00 em UTC ainda é 22/11 às 22:00 em São Paulo
        jdbc.update("""
                INSERT INTO movimentacoes (id, lote_id, tipo, quantidade, data_hora, observacao, usuario)
                VALUES (2000, 102, 'SAIDA', 1, '2026-11-23 01:00:00', 'noite', 'teste')""");

        mvc.perform(get("/api/movimentacoes").param("de", "2026-11-22").param("ate", "2026-11-22"))
                .andExpect(jsonPath("$.itens[*].id", contains(2000, 1002)));
    }

    @Test
    void periodoInvertidoRetorna400() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("de", "2026-11-30").param("ate", "2026-11-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erro").value("A data inicial deve ser anterior ou igual à data final."));
    }

    @Test
    void dataEmFormatoErradoRetorna422() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("de", "30/11/2026"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.erro").value("Informe a data inicial no formato AAAA-MM-DD."));
    }

    @Test
    void paginacao() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("tamanho", "4"))
                .andExpect(jsonPath("$.itens", hasSize(4)))
                .andExpect(jsonPath("$.total").value(9))
                .andExpect(jsonPath("$.totalPaginas").value(3));

        mvc.perform(get("/api/movimentacoes").param("tamanho", "4").param("pagina", "2"))
                .andExpect(jsonPath("$.itens", hasSize(1)))
                .andExpect(jsonPath("$.itens[0].observacao").value("Saldo inicial")); // a mais antiga
    }

    @Test
    void tamanhoDePaginaForaDoLimiteRetorna422() throws Exception {
        mvc.perform(get("/api/movimentacoes").param("tamanho", "500"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.campos.tamanho").exists());
    }

    @Test
    void indicadoresComOsDadosIniciais() throws Exception {
        mvc.perform(get("/api/indicadores"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidadesEmEstoque").value(86 + 18 + 29 + 42 + 64 + 22 + 15))
                .andExpect(jsonPath("$.produtos").value(6))
                .andExpect(jsonPath("$.lotesComSaldo").value(7))
                .andExpect(jsonPath("$.locais").value(4))
                .andExpect(jsonPath("$.lotesVencidos").value(0))
                .andExpect(jsonPath("$.lotesVencendo").value(2))
                .andExpect(jsonPath("$.prazoVencimentoDias").value(90))
                .andExpect(jsonPath("$.produtosAbaixoDoMinimo").value(3))
                .andExpect(jsonPath("$.saidasUltimos30Dias").value(14 + 6));
    }
}
