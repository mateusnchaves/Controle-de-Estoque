package com.desafio.estoque.exception;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Map;

/** Formato único de erro da API: {"erro": "...", "campos": {...}}. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErroResposta(String erro, Map<String, String> campos) {

    public ErroResposta(String erro) {
        this(erro, null);
    }
}
