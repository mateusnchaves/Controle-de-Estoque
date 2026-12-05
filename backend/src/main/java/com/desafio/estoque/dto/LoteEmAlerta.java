package com.desafio.estoque.dto;

import com.desafio.estoque.domain.LocalEstoque;
import com.desafio.estoque.domain.Lote;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Lote vencido ou perto de vencer, com o produto. */
public record LoteEmAlerta(
        Long id,
        String codigo,
        LocalDate validade,
        LocalEstoque local,
        int quantidade,
        String produtoCodigo,
        String produtoNome,
        long diasParaVencer) {  // negativo = já vencido

    public static LoteEmAlerta de(Lote lote, LocalDate hoje) {
        return new LoteEmAlerta(lote.getId(), lote.getCodigo(), lote.getValidade(), lote.getLocal(),
                lote.getQuantidade(), lote.getProduto().getCodigo(), lote.getProduto().getNome(),
                ChronoUnit.DAYS.between(hoje, lote.getValidade()));
    }
}
