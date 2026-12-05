package com.desafio.estoque.controller;

import com.desafio.estoque.dto.Indicadores;
import com.desafio.estoque.service.IndicadorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/indicadores")
@Tag(name = "Indicadores", description = "Números gerais para o painel.")
public class IndicadorController {

    private final IndicadorService indicadores;

    public IndicadorController(IndicadorService indicadores) {
        this.indicadores = indicadores;
    }

    @GetMapping
    @Operation(summary = "Indicadores do estoque",
            description = "Unidades, lotes, locais, alertas e saídas dos últimos 30 dias.")
    public Indicadores calcular() {
        return indicadores.calcular();
    }
}
