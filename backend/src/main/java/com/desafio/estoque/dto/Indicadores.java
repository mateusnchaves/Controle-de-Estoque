package com.desafio.estoque.dto;

/** Números gerais do estoque, para o painel. */
public record Indicadores(
        long unidadesEmEstoque,
        long produtos,
        long lotesComSaldo,
        long locais,
        int lotesVencidos,
        int lotesVencendo,
        int prazoVencimentoDias,
        int produtosAbaixoDoMinimo,
        long saidasUltimos30Dias) {
}
