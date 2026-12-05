package com.desafio.estoque.repository;

/** Utilitário para montar padrões LIKE a partir do texto digitado pelo usuário. */
final class Buscas {

    /** Caractere de escape do LIKE (evita a barra, que o MySQL trata como escape de string). */
    static final char ESCAPE = '!';

    private Buscas() {
    }

    /** "dip%" -> "%dip!%%": o que o usuário digita vira texto literal, nunca curinga. */
    static String padraoLike(String termo) {
        String escapado = termo.trim()
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
        return "%" + escapado + "%";
    }
}
