package com.desafio.estoque.controller;

import com.desafio.estoque.dto.AlertasDeVencimento;
import com.desafio.estoque.dto.ProdutoAbaixoDoMinimo;
import com.desafio.estoque.service.AlertaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/alertas")
@Tag(name = "Alertas", description = "Lotes vencidos ou perto do vencimento e produtos abaixo do mínimo.")
public class AlertaController {

    private final AlertaService alertas;

    public AlertaController(AlertaService alertas) {
        this.alertas = alertas;
    }

    @GetMapping("/vencimento")
    @Operation(summary = "Lotes vencidos e vencendo")
    public AlertasDeVencimento vencimento(
            @Parameter(description = "Janela em dias a partir de hoje (fuso de São Paulo)")
            @RequestParam(defaultValue = "90") @Min(1) @Max(3650) int dias) {
        return alertas.vencimento(dias);
    }

    @GetMapping("/estoque-minimo")
    @Operation(summary = "Produtos abaixo do mínimo",
            description = "O saldo de cada produto é a soma dos lotes em todos os locais.")
    public List<ProdutoAbaixoDoMinimo> estoqueMinimo() {
        return alertas.estoqueMinimo();
    }
}
