package com.desafio.estoque.dto;

import com.desafio.estoque.domain.TipoMovimentacao;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Corpo do POST /api/movimentacoes. */
public record NovaMovimentacao(
        @Schema(example = "102") @NotNull Long loteId,
        @Schema(example = "SAIDA") @NotNull TipoMovimentacao tipo,
        @Schema(example = "5") @NotNull @Positive Integer quantidade,
        @Schema(example = "Separação de pedido") @Size(max = 200) String observacao) {
}
