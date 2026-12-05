package com.desafio.estoque.service;

import com.desafio.estoque.domain.Lote;
import com.desafio.estoque.domain.Movimentacao;
import com.desafio.estoque.domain.TipoMovimentacao;
import com.desafio.estoque.dto.MovimentacaoResposta;
import com.desafio.estoque.dto.NovaMovimentacao;
import com.desafio.estoque.exception.LoteNaoEncontradoException;
import com.desafio.estoque.exception.SaldoInsuficienteException;
import com.desafio.estoque.repository.LoteRepository;
import com.desafio.estoque.repository.MovimentacaoRepository;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Registro de entradas e saídas. A regra principal: uma saída nunca deixa o saldo negativo. */
@Service
public class MovimentacaoService {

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
}
