package com.desafio.estoque.dto;

import java.util.List;

/** Produto com seus lotes. saldoTotal soma todos os locais, mesmo com filtro por local. */
public record ProdutoResposta(
        Long id,
        String codigo,
        String nome,
        String categoria,
        int estoqueMinimo,
        long saldoTotal,
        List<LoteResposta> lotes) {
}
