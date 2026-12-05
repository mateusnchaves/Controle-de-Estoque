package com.desafio.estoque.controller;

import com.desafio.estoque.domain.LocalEstoque;
import com.desafio.estoque.dto.ProdutoResposta;
import com.desafio.estoque.service.EstoqueService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@Tag(name = "Estoque", description = "Produtos, lotes e locais, com busca e filtro.")
public class EstoqueController {

    private final EstoqueService estoque;

    public EstoqueController(EstoqueService estoque) {
        this.estoque = estoque;
    }

    @GetMapping("/produtos")
    @Operation(summary = "Listar produtos e lotes",
            description = "A busca olha nome e código do produto e código do lote, sem diferenciar maiúsculas nem acentos.")
    public List<ProdutoResposta> listarProdutos(
            @Parameter(description = "Ex.: dipirona, MED-002, AMX-A2402") @RequestParam(required = false) String busca,
            @RequestParam(required = false) LocalEstoque local) {
        return estoque.listarProdutos(busca, local);
    }

    @GetMapping("/locais")
    @Operation(summary = "Listar locais de estoque")
    public List<LocalEstoque> listarLocais() {
        return estoque.listarLocais();
    }
}
