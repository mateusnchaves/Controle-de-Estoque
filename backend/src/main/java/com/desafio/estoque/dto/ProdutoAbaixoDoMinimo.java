package com.desafio.estoque.dto;

public record ProdutoAbaixoDoMinimo(
        Long id,
        String codigo,
        String nome,
        int estoqueMinimo,
        long saldoTotal,   // soma dos lotes em todos os locais
        long falta) {
}
