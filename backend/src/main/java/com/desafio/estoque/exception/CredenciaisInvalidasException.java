package com.desafio.estoque.exception;

import org.springframework.http.HttpStatus;

/** Mesma mensagem para usuário inexistente e senha errada: não revela quais usuários existem. */
public class CredenciaisInvalidasException extends RegraDeNegocioException {

    public CredenciaisInvalidasException() {
        super(HttpStatus.UNAUTHORIZED, "Usuário ou senha incorretos.");
    }
}
