package com.desafio.estoque.exception;

import org.springframework.http.HttpStatus;

/** Erro previsto pelas regras do sistema; carrega o status HTTP e a mensagem para o usuário. */
public abstract class RegraDeNegocioException extends RuntimeException {

    private final HttpStatus status;

    protected RegraDeNegocioException(HttpStatus status, String mensagem) {
        super(mensagem);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
