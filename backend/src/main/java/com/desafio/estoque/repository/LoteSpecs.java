package com.desafio.estoque.repository;

import com.desafio.estoque.domain.LocalEstoque;
import com.desafio.estoque.domain.Lote;
import com.desafio.estoque.domain.Produto;
import jakarta.persistence.criteria.Join;
import org.springframework.data.jpa.domain.Specification;

/**
 * Filtros da listagem de lotes. A busca não diferencia maiúsculas nem acentos porque o
 * MySQL usa o collation utf8mb4_0900_ai_ci ("ai" = accent insensitive, "ci" = case insensitive).
 */
public final class LoteSpecs {

    private LoteSpecs() {
    }

    /** Nome ou código do produto, ou código do lote, contendo o termo. */
    public static Specification<Lote> busca(String termo) {
        String padrao = Buscas.padraoLike(termo);
        return (lote, consulta, cb) -> {
            Join<Lote, Produto> produto = lote.join("produto");
            return cb.or(
                    cb.like(produto.get("nome"), padrao, Buscas.ESCAPE),
                    cb.like(produto.get("codigo"), padrao, Buscas.ESCAPE),
                    cb.like(lote.get("codigo"), padrao, Buscas.ESCAPE));
        };
    }

    public static Specification<Lote> local(LocalEstoque local) {
        return (lote, consulta, cb) -> cb.equal(lote.get("local"), local);
    }
}
