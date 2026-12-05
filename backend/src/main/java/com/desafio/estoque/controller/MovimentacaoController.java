package com.desafio.estoque.controller;

import com.desafio.estoque.dto.MovimentacaoResposta;
import com.desafio.estoque.dto.NovaMovimentacao;
import com.desafio.estoque.service.MovimentacaoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/movimentacoes")
@Tag(name = "Movimentações", description = "Entradas, saídas e o histórico (imutável).")
public class MovimentacaoController {

    private final MovimentacaoService movimentacoes;

    public MovimentacaoController(MovimentacaoService movimentacoes) {
        this.movimentacoes = movimentacoes;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Registrar entrada ou saída",
            description = "Uma saída nunca deixa o saldo do lote negativo: sem saldo, responde 409.")
    public MovimentacaoResposta registrar(@Valid @RequestBody NovaMovimentacao dados, Principal usuario) {
        return movimentacoes.registrar(dados, usuario == null ? "sistema" : usuario.getName());
    }
}
