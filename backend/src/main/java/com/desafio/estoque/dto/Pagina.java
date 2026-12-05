package com.desafio.estoque.dto;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Resposta paginada com nomes em português (pagina começa em 0). */
public record Pagina<T>(List<T> itens, long total, int pagina, int tamanho, int totalPaginas) {

    public static <E, T> Pagina<T> de(Page<E> pagina, Function<E, T> conversor) {
        return new Pagina<>(pagina.getContent().stream().map(conversor).toList(), pagina.getTotalElements(),
                pagina.getNumber(), pagina.getSize(), pagina.getTotalPages());
    }
}
