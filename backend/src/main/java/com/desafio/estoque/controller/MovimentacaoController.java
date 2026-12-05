package com.desafio.estoque.controller;

import com.desafio.estoque.domain.TipoMovimentacao;
import com.desafio.estoque.dto.FiltroHistorico;
import com.desafio.estoque.dto.MovimentacaoResposta;
import com.desafio.estoque.dto.NovaMovimentacao;
import com.desafio.estoque.dto.Pagina;
import com.desafio.estoque.service.MovimentacaoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.security.Principal;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
            description = "Só o perfil OPERADOR. Uma saída nunca deixa o saldo do lote negativo: sem saldo, responde 409.")
    public MovimentacaoResposta registrar(@Valid @RequestBody NovaMovimentacao dados, Principal usuario) {
        return movimentacoes.registrar(dados, usuario.getName()); // login de quem está no token
    }

    @GetMapping
    @Operation(summary = "Histórico de movimentações",
            description = "Da mais recente para a mais antiga. As datas consideram dias inteiros no fuso de São Paulo.")
    public Pagina<MovimentacaoResposta> historico(
            @RequestParam(required = false) Long loteId,
            @RequestParam(required = false) TipoMovimentacao tipo,
            @Parameter(description = "Nome ou código do produto, ou código do lote")
            @RequestParam(required = false) String busca,
            @Parameter(description = "Data inicial (AAAA-MM-DD), inclusive") @RequestParam(required = false) LocalDate de,
            @Parameter(description = "Data final (AAAA-MM-DD), inclusive") @RequestParam(required = false) LocalDate ate,
            @Parameter(description = "Começa em 0") @RequestParam(defaultValue = "0") @Min(0) int pagina,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int tamanho) {
        return movimentacoes.historico(new FiltroHistorico(loteId, tipo, busca, de, ate), pagina, tamanho);
    }
}
