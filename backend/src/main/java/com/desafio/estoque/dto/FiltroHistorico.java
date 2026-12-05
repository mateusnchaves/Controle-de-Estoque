package com.desafio.estoque.dto;

import com.desafio.estoque.domain.TipoMovimentacao;
import java.time.LocalDate;

/** Filtros do histórico; todos opcionais. As datas valem como dias inteiros em São Paulo. */
public record FiltroHistorico(
        Long loteId,
        TipoMovimentacao tipo,
        String busca,
        LocalDate de,
        LocalDate ate) {
}
