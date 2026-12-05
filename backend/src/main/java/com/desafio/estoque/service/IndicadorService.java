package com.desafio.estoque.service;

import com.desafio.estoque.config.EstoqueProperties;
import com.desafio.estoque.domain.TipoMovimentacao;
import com.desafio.estoque.dto.AlertasDeVencimento;
import com.desafio.estoque.dto.Indicadores;
import com.desafio.estoque.repository.LoteRepository;
import com.desafio.estoque.repository.MovimentacaoRepository;
import com.desafio.estoque.repository.ProdutoRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class IndicadorService {

    private final LoteRepository lotes;
    private final ProdutoRepository produtos;
    private final MovimentacaoRepository movimentacoes;
    private final AlertaService alertas;
    private final Clock relogio;
    private final int prazoVencimento;

    public IndicadorService(LoteRepository lotes, ProdutoRepository produtos, MovimentacaoRepository movimentacoes,
                            AlertaService alertas, Clock relogio, EstoqueProperties propriedades) {
        this.lotes = lotes;
        this.produtos = produtos;
        this.movimentacoes = movimentacoes;
        this.alertas = alertas;
        this.relogio = relogio;
        this.prazoVencimento = propriedades.prazoVencimentoDias();
    }

    public Indicadores calcular() {
        AlertasDeVencimento vencimento = alertas.vencimento(prazoVencimento);
        Instant ha30Dias = LocalDate.now(relogio).minusDays(30).atStartOfDay(relogio.getZone()).toInstant();

        return new Indicadores(
                lotes.somarUnidades(),
                produtos.count(),
                lotes.countByQuantidadeGreaterThan(0),
                lotes.contarLocais(),
                vencimento.vencidos().size(),
                vencimento.aVencer().size(),
                prazoVencimento,
                alertas.estoqueMinimo().size(),
                movimentacoes.somarQuantidade(TipoMovimentacao.SAIDA, ha30Dias));
    }
}
