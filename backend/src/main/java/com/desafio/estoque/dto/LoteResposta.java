package com.desafio.estoque.dto;

import com.desafio.estoque.domain.LocalEstoque;
import java.time.LocalDate;

/** Lote dentro da listagem de produtos. */
public record LoteResposta(
        Long id,
        String codigo,
        LocalDate validade,
        LocalEstoque local,
        int quantidade,
        long diasParaVencer) {  // negativo = já vencido
}
