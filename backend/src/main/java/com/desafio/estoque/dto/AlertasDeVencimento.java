package com.desafio.estoque.dto;

import java.time.LocalDate;
import java.util.List;

/** Lotes vencidos e lotes que vencem em até {@code dias} dias, ordenados pela validade. */
public record AlertasDeVencimento(
        LocalDate dataBase,
        int dias,
        List<LoteEmAlerta> vencidos,
        List<LoteEmAlerta> aVencer) {
}
