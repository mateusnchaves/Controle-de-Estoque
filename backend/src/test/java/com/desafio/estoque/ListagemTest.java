package com.desafio.estoque;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

class ListagemTest extends TesteDeIntegracao {

    @Test
    void listaTodosOsProdutosComSeusLotes() throws Exception {
        mvc.perform(get("/api/produtos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[*].lotes[*].codigo", hasSize(7)))
                .andExpect(jsonPath("$[0].nome").value("Amoxicilina 500 mg")); // ordem alfabética
    }

    @Test
    void buscaIgnoraMaiusculasEAcentos() throws Exception {
        mvc.perform(get("/api/produtos").param("busca", "FISIOLOGICO"))
                .andExpect(jsonPath("$[*].codigo", contains("MED-006")));
    }

    @Test
    void buscaPorCodigoDoProdutoEDoLote() throws Exception {
        mvc.perform(get("/api/produtos").param("busca", "med-004"))
                .andExpect(jsonPath("$[*].nome", contains("Losartana 50 mg")));
        mvc.perform(get("/api/produtos").param("busca", "dip-b2404"))
                .andExpect(jsonPath("$[*].lotes[*].codigo", contains("DIP-B2404")));
    }

    @Test
    void buscaTrataCuringasComoTextoComum() throws Exception {
        mvc.perform(get("/api/produtos").param("busca", "%"))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void filtraPorLocalECombinaComABusca() throws Exception {
        mvc.perform(get("/api/produtos").param("local", "CENTRAL"))
                .andExpect(jsonPath("$[*].lotes[*].codigo",
                        containsInAnyOrder("DIP-A2401", "LOS-D2405", "OME-B2403", "PAR-C2312")));
        mvc.perform(get("/api/produtos").param("busca", "dipirona").param("local", "FRACIONADOS"))
                .andExpect(jsonPath("$[*].lotes[*].codigo", contains("DIP-B2404")));
    }

    @Test
    void saldoTotalSomaTodosOsLocaisMesmoComFiltro() throws Exception {
        // Dipirona: 86 (CENTRAL) + 18 (FRACIONADOS)
        mvc.perform(get("/api/produtos").param("busca", "MED-001").param("local", "FRACIONADOS"))
                .andExpect(jsonPath("$[0].saldoTotal").value(104))
                .andExpect(jsonPath("$[0].lotes", hasSize(1)));
    }

    @Test
    void loteInformaQuantosDiasFaltamParaVencer() throws Exception {
        mvc.perform(get("/api/produtos").param("busca", "PAR-C2312"))
                .andExpect(jsonPath("$[0].lotes[0].diasParaVencer").value(42));
    }

    @Test
    void localInvalidoRetorna422ComMensagemClara() throws Exception {
        mvc.perform(get("/api/produtos").param("local", "DEPOSITO"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.erro")
                        .value("Local inválido. Use CENTRAL, FRACIONADOS, CONTROLADOS ou VOLUMOSOS."));
    }

    @Test
    void listaOsLocais() throws Exception {
        mvc.perform(get("/api/locais"))
                .andExpect(jsonPath("$", contains("CENTRAL", "FRACIONADOS", "CONTROLADOS", "VOLUMOSOS")));
    }

    @Test
    void enderecoInexistenteRetorna404NoFormatoPadrao() throws Exception {
        mvc.perform(get("/api/nao-existe"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.erro").value("Endereço não encontrado."));
    }
}
