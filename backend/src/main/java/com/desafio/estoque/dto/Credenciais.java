package com.desafio.estoque.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

public record Credenciais(
        @Schema(example = "operador") @NotBlank String login,
        @Schema(example = "sua-senha") @NotBlank String senha) {
}
