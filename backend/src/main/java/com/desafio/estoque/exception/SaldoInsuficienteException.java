package com.desafio.estoque.exception;

import org.springframework.http.HttpStatus;

public class SaldoInsuficienteException extends RegraDeNegocioException {

    public SaldoInsuficienteException(int disponivel, int solicitado) {
        super(HttpStatus.CONFLICT,
                "Saldo insuficiente: disponível " + disponivel + ", solicitado " + solicitado + ".");
    }
}
