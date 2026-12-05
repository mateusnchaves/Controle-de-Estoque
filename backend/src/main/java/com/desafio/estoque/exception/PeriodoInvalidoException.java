package com.desafio.estoque.exception;

import org.springframework.http.HttpStatus;

public class PeriodoInvalidoException extends RegraDeNegocioException {

    public PeriodoInvalidoException() {
        super(HttpStatus.BAD_REQUEST, "A data inicial deve ser anterior ou igual à data final.");
    }
}
