package com.desafio.estoque.dto;

import java.time.Instant;

/** Resposta do login: o token vai no cabeçalho "Authorization: Bearer <token>". */
public record Sessao(String token, String tipo, Instant expiraEm, UsuarioResposta usuario) {
}
