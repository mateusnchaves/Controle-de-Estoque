package com.desafio.estoque.repository;

import com.desafio.estoque.domain.Lote;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface LoteRepository extends JpaRepository<Lote, Long>, JpaSpecificationExecutor<Lote> {

    /** Já traz o produto de cada lote na mesma consulta (evita N+1). */
    @Override
    @EntityGraph(attributePaths = "produto")
    List<Lote> findAll(Specification<Lote> filtro, Sort ordem);

    /** Saldo de cada produto somando todos os locais. */
    @Query("select l.produto.id as produtoId, sum(l.quantidade) as total from Lote l group by l.produto.id")
    List<SaldoPorProduto> somarSaldoPorProduto();

    interface SaldoPorProduto {
        Long getProdutoId();

        Long getTotal();
    }
}
