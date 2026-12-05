package com.desafio.estoque.dto;

import com.desafio.estoque.domain.LocalEstoque;
import com.desafio.estoque.domain.Movimentacao;
import com.desafio.estoque.domain.TipoMovimentacao;
import java.time.Instant;

/** Uma movimentação do histórico, com os dados do lote e do produto. */
public record MovimentacaoResposta(
        Long id,
        Long loteId,
        String loteCodigo,
        LocalEstoque local,
        String produtoCodigo,
        String produtoNome,
        TipoMovimentacao tipo,
        int quantidade,
        Instant dataHora,          // UTC
        String observacao,
        String usuario,            // login de quem registrou
        int saldoAtualLote) {

    public static MovimentacaoResposta de(Movimentacao m) {
        var lote = m.getLote();
        var produto = lote.getProduto();
        return new MovimentacaoResposta(m.getId(), lote.getId(), lote.getCodigo(), lote.getLocal(),
                produto.getCodigo(), produto.getNome(), m.getTipo(), m.getQuantidade(), m.getDataHora(),
                m.getObservacao(), m.getUsuario(), lote.getQuantidade());
    }
}
