package com.desafio.estoque;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

/** "Hoje" é 04/12/2026 (ver RelogioFixo). */
class AlertaTest extends TesteDeIntegracao {

    @Test
    void vencimentoEm90DiasComOsDadosIniciais() throws Exception {
        mvc.perform(get("/api/alertas/vencimento"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dataBase").value("2026-12-04"))
                .andExpect(jsonPath("$.vencidos", empty()))
                .andExpect(jsonPath("$.aVencer[*].codigo", contains("PAR-C2312", "AMX-A2402"))) // por validade
                .andExpect(jsonPath("$.aVencer[0].diasParaVencer").value(42))
                .andExpect(jsonPath("$.aVencer[0].produtoNome").value("Paracetamol 750 mg"));
    }

    @Test
    void lotesVencidosAparecemSeparados() throws Exception {
        jdbc.update("UPDATE lotes SET validade = '2026-11-01' WHERE id = 105"); // LOS-D2405

        mvc.perform(get("/api/alertas/vencimento"))
                .andExpect(jsonPath("$.vencidos[*].codigo", contains("LOS-D2405")))
                .andExpect(jsonPath("$.vencidos[0].diasParaVencer").value(-33))
                .andExpect(jsonPath("$.aVencer[*].codigo", contains("PAR-C2312", "AMX-A2402")));
    }

    @Test
    void loteQueVenceHojeAindaNaoEstaVencido() throws Exception {
        jdbc.update("UPDATE lotes SET validade = '2026-12-04' WHERE id = 105");

        mvc.perform(get("/api/alertas/vencimento").param("dias", "1"))
                .andExpect(jsonPath("$.vencidos", empty()))
                .andExpect(jsonPath("$.aVencer[*].codigo", contains("LOS-D2405")))
                .andExpect(jsonPath("$.aVencer[0].diasParaVencer").value(0));
    }

    @Test
    void loteZeradoNaoGeraAlerta() throws Exception {
        jdbc.update("UPDATE lotes SET quantidade = 0 WHERE id = 103"); // PAR-C2312

        mvc.perform(get("/api/alertas/vencimento"))
                .andExpect(jsonPath("$.aVencer[*].codigo", contains("AMX-A2402")));
    }

    @Test
    void prazoForaDoIntervaloRetorna422() throws Exception {
        mvc.perform(get("/api/alertas/vencimento").param("dias", "0"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.erro").value("O prazo deve ser um número inteiro de dias entre 1 e 3650."));
    }

    @Test
    void estoqueMinimoSomaOsLotesDeTodosOsLocais() throws Exception {
        mvc.perform(get("/api/alertas/estoque-minimo"))
                .andExpect(jsonPath("$[*].nome",
                        contains("Omeprazol 20 mg", "Paracetamol 750 mg", "Soro fisiológico 500 ml")))
                .andExpect(jsonPath("$[*].falta", contains(8, 6, 5)))
                .andExpect(jsonPath("$[1].saldoTotal").value(29))
                .andExpect(jsonPath("$[1].estoqueMinimo").value(35))
                // Dipirona: 86 (CENTRAL) + 18 (FRACIONADOS) = 104 >= 40
                .andExpect(jsonPath("$[*].codigo", not(hasItem("MED-001"))));
    }

    @Test
    void saidaPodeColocarProdutoAbaixoDoMinimo() throws Exception {
        jdbc.update("UPDATE lotes SET quantidade = 24 WHERE id = 105"); // Losartana: mínimo 30

        mvc.perform(get("/api/alertas/estoque-minimo"))
                .andExpect(jsonPath("$[?(@.codigo == 'MED-004')].falta", contains(6)));
    }
}
