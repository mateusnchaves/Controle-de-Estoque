package com.desafio.estoque.service;

import com.desafio.estoque.dto.AlertasDeVencimento;
import com.desafio.estoque.dto.LoteEmAlerta;
import com.desafio.estoque.dto.ProdutoAbaixoDoMinimo;
import com.desafio.estoque.repository.LoteRepository;
import com.desafio.estoque.repository.LoteRepository.SaldoPorProduto;
import com.desafio.estoque.repository.ProdutoRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AlertaService {

    private static final Sort POR_VALIDADE = Sort.by("validade", "produto.nome");

    private final LoteRepository lotes;
    private final ProdutoRepository produtos;
    private final Clock relogio;

    public AlertaService(LoteRepository lotes, ProdutoRepository produtos, Clock relogio) {
        this.lotes = lotes;
        this.produtos = produtos;
        this.relogio = relogio;
    }

    /**
     * Lotes com saldo vencidos ou que vencem em até {@code dias} dias. Um lote que vence hoje
     * ainda não está vencido (pode ser usado até o fim do dia). Lotes zerados não geram alerta.
     */
    public AlertasDeVencimento vencimento(int dias) {
        LocalDate hoje = LocalDate.now(relogio);
        List<LoteEmAlerta> alertas = lotes
                .findByQuantidadeGreaterThanAndValidadeLessThanEqual(0, hoje.plusDays(dias), POR_VALIDADE)
                .stream()
                .map(lote -> LoteEmAlerta.de(lote, hoje))
                .toList();

        Map<Boolean, List<LoteEmAlerta>> separados = alertas.stream()
                .collect(Collectors.partitioningBy(alerta -> alerta.diasParaVencer() < 0));
        return new AlertasDeVencimento(hoje, dias, separados.get(true), separados.get(false));
    }

    /** Produtos cujo saldo somado em todos os locais está abaixo do estoque mínimo. */
    public List<ProdutoAbaixoDoMinimo> estoqueMinimo() {
        Map<Long, Long> saldos = lotes.somarSaldoPorProduto().stream()
                .collect(Collectors.toMap(SaldoPorProduto::getProdutoId, SaldoPorProduto::getTotal));

        return produtos.findAll().stream()
                .map(p -> {
                    long saldo = saldos.getOrDefault(p.getId(), 0L);
                    return new ProdutoAbaixoDoMinimo(p.getId(), p.getCodigo(), p.getNome(),
                            p.getEstoqueMinimo(), saldo, p.getEstoqueMinimo() - saldo);
                })
                .filter(produto -> produto.falta() > 0)
                .sorted(Comparator.comparingLong(ProdutoAbaixoDoMinimo::falta).reversed()
                        .thenComparing(ProdutoAbaixoDoMinimo::nome))
                .toList();
    }
}
