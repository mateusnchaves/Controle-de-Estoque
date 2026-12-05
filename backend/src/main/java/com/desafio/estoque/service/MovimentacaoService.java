package com.desafio.estoque.service;

import com.desafio.estoque.domain.Lote;
import com.desafio.estoque.domain.Movimentacao;
import com.desafio.estoque.domain.TipoMovimentacao;
import com.desafio.estoque.dto.FiltroHistorico;
import com.desafio.estoque.dto.MovimentacaoResposta;
import com.desafio.estoque.dto.NovaMovimentacao;
import com.desafio.estoque.dto.Pagina;
import com.desafio.estoque.exception.LoteNaoEncontradoException;
import com.desafio.estoque.exception.PeriodoInvalidoException;
import com.desafio.estoque.exception.SaldoInsuficienteException;
import com.desafio.estoque.repository.LoteRepository;
import com.desafio.estoque.repository.MovimentacaoRepository;
import com.desafio.estoque.repository.MovimentacaoSpecs;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Registro de entradas e saídas. A regra principal: uma saída nunca deixa o saldo negativo. */
@Service
public class MovimentacaoService {

    private static final Sort MAIS_RECENTES_PRIMEIRO = Sort.by(Sort.Order.desc("dataHora"), Sort.Order.desc("id"));

    private final LoteRepository lotes;
    private final MovimentacaoRepository movimentacoes;
    private final Clock relogio;

    public MovimentacaoService(LoteRepository lotes, MovimentacaoRepository movimentacoes, Clock relogio) {
        this.lotes = lotes;
        this.movimentacoes = movimentacoes;
        this.relogio = relogio;
    }

    /**
     * Atualiza o saldo e grava o histórico na mesma transação: ou acontecem os dois, ou nenhum.
     */
    @Transactional
    public MovimentacaoResposta registrar(NovaMovimentacao dados, String usuario) {
        Long loteId = dados.loteId();
        int quantidade = dados.quantidade();

        int linhasAlteradas = dados.tipo() == TipoMovimentacao.SAIDA
                ? lotes.debitar(loteId, quantidade)
                : lotes.creditar(loteId, quantidade);

        Lote lote = lotes.findById(loteId).orElseThrow(() -> new LoteNaoEncontradoException(loteId));
        if (linhasAlteradas == 0) {
            // o lote existe, então o UPDATE não aconteceu por falta de saldo
            throw new SaldoInsuficienteException(lote.getQuantidade(), quantidade);
        }

        String observacao = dados.observacao() == null ? "" : dados.observacao().strip();
        Movimentacao movimentacao = movimentacoes.save(
                new Movimentacao(lote, dados.tipo(), quantidade, Instant.now(relogio), observacao, usuario));
        return MovimentacaoResposta.de(movimentacao);
    }

    /** Histórico do mais recente ao mais antigo, com filtros e paginação. */
    @Transactional(readOnly = true)
    public Pagina<MovimentacaoResposta> historico(FiltroHistorico filtro, int pagina, int tamanho) {
        if (filtro.de() != null && filtro.ate() != null && filtro.de().isAfter(filtro.ate())) {
            throw new PeriodoInvalidoException();
        }

        List<Specification<Movimentacao>> filtros = new ArrayList<>();
        if (filtro.loteId() != null) {
            filtros.add(MovimentacaoSpecs.doLote(filtro.loteId()));
        }
        if (filtro.tipo() != null) {
            filtros.add(MovimentacaoSpecs.doTipo(filtro.tipo()));
        }
        if (filtro.busca() != null && !filtro.busca().isBlank()) {
            filtros.add(MovimentacaoSpecs.busca(filtro.busca()));
        }
        if (filtro.de() != null) {
            filtros.add(MovimentacaoSpecs.aPartirDe(inicioDoDia(filtro.de())));
        }
        if (filtro.ate() != null) {
            // "até 22/11" inclui o dia 22 inteiro: tudo antes do início do dia 23
            filtros.add(MovimentacaoSpecs.antesDe(inicioDoDia(filtro.ate().plusDays(1))));
        }

        return Pagina.de(
                movimentacoes.findAll(Specification.allOf(filtros), PageRequest.of(pagina, tamanho, MAIS_RECENTES_PRIMEIRO)),
                MovimentacaoResposta::de);
    }

    /** 00:00 do dia no fuso de São Paulo, como instante UTC (é assim que as datas estão gravadas). */
    private Instant inicioDoDia(LocalDate dia) {
        return dia.atStartOfDay(relogio.getZone()).toInstant();
    }
}
