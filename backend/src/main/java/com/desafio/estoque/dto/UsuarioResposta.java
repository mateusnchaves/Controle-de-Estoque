package com.desafio.estoque.dto;

import com.desafio.estoque.domain.Papel;

public record UsuarioResposta(String login, String nome, Papel papel) {
}
