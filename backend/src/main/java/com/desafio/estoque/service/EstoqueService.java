package com.desafio.estoque.service;

import com.desafio.estoque.domain.LocalEstoque;
import com.desafio.estoque.domain.Lote;
import com.desafio.estoque.domain.Produto;
import com.desafio.estoque.dto.LoteResposta;
import com.desafio.estoque.dto.ProdutoResposta;
import com.desafio.estoque.repository.LoteRepository;
import com.desafio.estoque.repository.LoteRepository.SaldoPorProduto;
import com.desafio.estoque.repository.LoteSpecs;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Consulta do estoque: produtos com seus lotes, busca e filtro por local. */
@Service
@Transactional(readOnly = true)
public class EstoqueService {

    private static final Sort POR_PRODUTO_E_VALIDADE = Sort.by("produto.nome", "validade");

    private final LoteRepository lotes;
    private final Clock relogio;

    public EstoqueService(LoteRepository lotes, Clock relogio) {
        this.lotes = lotes;
        this.relogio = relogio;
    }

    public List<ProdutoResposta> listarProdutos(String busca, LocalEstoque local) {
        List<Specification<Lote>> filtros = new ArrayList<>();
        if (busca != null && !busca.isBlank()) {
            filtros.add(LoteSpecs.busca(busca));
        }
        if (local != null) {
            filtros.add(LoteSpecs.local(local));
        }

        List<Lote> encontrados = lotes.findAll(Specification.allOf(filtros), POR_PRODUTO_E_VALIDADE);
        Map<Long, Long> saldoPorProduto = lotes.somarSaldoPorProduto().stream()
                .collect(Collectors.toMap(SaldoPorProduto::getProdutoId, SaldoPorProduto::getTotal));
        LocalDate hoje = LocalDate.now(relogio);

        // Agrupa os lotes por produto, mantendo a ordem (nome do produto, validade).
        Map<Produto, List<LoteResposta>> agrupados = new LinkedHashMap<>();
        for (Lote lote : encontrados) {
            agrupados.computeIfAbsent(lote.getProduto(), p -> new ArrayList<>())
                    .add(paraResposta(lote, hoje));
        }

        return agrupados.entrySet().stream()
                .map(item -> {
                    Produto p = item.getKey();
                    return new ProdutoResposta(p.getId(), p.getCodigo(), p.getNome(), p.getCategoria(),
                            p.getEstoqueMinimo(), saldoPorProduto.getOrDefault(p.getId(), 0L), item.getValue());
                })
                .toList();
    }

    public List<LocalEstoque> listarLocais() {
        return List.of(LocalEstoque.values());
    }

    static long diasParaVencer(LocalDate validade, LocalDate hoje) {
        return ChronoUnit.DAYS.between(hoje, validade);
    }

    private static LoteResposta paraResposta(Lote lote, LocalDate hoje) {
        return new LoteResposta(lote.getId(), lote.getCodigo(), lote.getValidade(), lote.getLocal(),
                lote.getQuantidade(), diasParaVencer(lote.getValidade(), hoje));
    }
}
