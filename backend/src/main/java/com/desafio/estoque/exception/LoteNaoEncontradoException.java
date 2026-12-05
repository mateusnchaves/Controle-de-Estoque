package com.desafio.estoque.exception;

import org.springframework.http.HttpStatus;

public class LoteNaoEncontradoException extends RegraDeNegocioException {

    public LoteNaoEncontradoException(Long loteId) {
        super(HttpStatus.NOT_FOUND, "Lote " + loteId + " não encontrado.");
    }
}
