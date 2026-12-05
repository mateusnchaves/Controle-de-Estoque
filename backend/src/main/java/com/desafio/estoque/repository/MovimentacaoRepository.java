package com.desafio.estoque.repository;

import com.desafio.estoque.domain.Movimentacao;
import com.desafio.estoque.domain.TipoMovimentacao;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface MovimentacaoRepository
        extends JpaRepository<Movimentacao, Long>, JpaSpecificationExecutor<Movimentacao> {

    /** Já traz lote e produto de cada movimentação na mesma consulta (evita N+1). */
    @Override
    @EntityGraph(attributePaths = {"lote", "lote.produto"})
    Page<Movimentacao> findAll(Specification<Movimentacao> filtro, Pageable pagina);

    @Query("select coalesce(sum(m.quantidade), 0) from Movimentacao m "
            + "where m.tipo = :tipo and m.dataHora >= :desde")
    long somarQuantidade(TipoMovimentacao tipo, Instant desde);
}
