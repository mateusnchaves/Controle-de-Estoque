package com.desafio.estoque.repository;

import com.desafio.estoque.domain.Lote;
import com.desafio.estoque.domain.Movimentacao;
import com.desafio.estoque.domain.Produto;
import com.desafio.estoque.domain.TipoMovimentacao;
import jakarta.persistence.criteria.Join;
import java.time.Instant;
import org.springframework.data.jpa.domain.Specification;

/** Filtros do histórico de movimentações. */
public final class MovimentacaoSpecs {

    private MovimentacaoSpecs() {
    }

    public static Specification<Movimentacao> doLote(Long loteId) {
        return (m, consulta, cb) -> cb.equal(m.get("lote").get("id"), loteId);
    }

    public static Specification<Movimentacao> doTipo(TipoMovimentacao tipo) {
        return (m, consulta, cb) -> cb.equal(m.get("tipo"), tipo);
    }

    /** Nome ou código do produto, ou código do lote. */
    public static Specification<Movimentacao> busca(String termo) {
        String padrao = Buscas.padraoLike(termo);
        return (m, consulta, cb) -> {
            Join<Movimentacao, Lote> lote = m.join("lote");
            Join<Lote, Produto> produto = lote.join("produto");
            return cb.or(
                    cb.like(produto.get("nome"), padrao, Buscas.ESCAPE),
                    cb.like(produto.get("codigo"), padrao, Buscas.ESCAPE),
                    cb.like(lote.get("codigo"), padrao, Buscas.ESCAPE));
        };
    }

    public static Specification<Movimentacao> aPartirDe(Instant inicio) {
        return (m, consulta, cb) -> cb.greaterThanOrEqualTo(m.get("dataHora"), inicio);
    }

    public static Specification<Movimentacao> antesDe(Instant fim) {
        return (m, consulta, cb) -> cb.lessThan(m.get("dataHora"), fim);
    }
}
