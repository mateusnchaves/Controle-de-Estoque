package com.desafio.estoque.repository;

import com.desafio.estoque.domain.Lote;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface LoteRepository extends JpaRepository<Lote, Long>, JpaSpecificationExecutor<Lote> {

    /** Já traz o produto de cada lote na mesma consulta (evita N+1). */
    @Override
    @EntityGraph(attributePaths = "produto")
    List<Lote> findAll(Specification<Lote> filtro, Sort ordem);

    /**
     * Desconta a quantidade só se houver saldo, numa única instrução atômica no banco.
     * Retorna 0 se o lote não existe ou se o saldo não basta; nesse caso nada muda.
     * Duas saídas simultâneas não conseguem passar juntas: o banco trava a linha durante o UPDATE.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Lote l set l.quantidade = l.quantidade - :quantidade "
            + "where l.id = :loteId and l.quantidade >= :quantidade")
    int debitar(Long loteId, int quantidade);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Lote l set l.quantidade = l.quantidade + :quantidade where l.id = :loteId")
    int creditar(Long loteId, int quantidade);

    /** Lotes com saldo cuja validade é até a data informada (vencidos e vencendo). */
    @EntityGraph(attributePaths = "produto")
    List<Lote> findByQuantidadeGreaterThanAndValidadeLessThanEqual(int quantidade, LocalDate validade, Sort ordem);

    long countByQuantidadeGreaterThan(int quantidade);

    @Query("select coalesce(sum(l.quantidade), 0) from Lote l")
    long somarUnidades();

    @Query("select count(distinct l.local) from Lote l")
    long contarLocais();

    /** Saldo de cada produto somando todos os locais. */
    @Query("select l.produto.id as produtoId, sum(l.quantidade) as total from Lote l group by l.produto.id")
    List<SaldoPorProduto> somarSaldoPorProduto();

    interface SaldoPorProduto {
        Long getProdutoId();

        Long getTotal();
    }
}
