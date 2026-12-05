package com.desafio.estoque.controller;

import com.desafio.estoque.domain.Papel;
import com.desafio.estoque.dto.Credenciais;
import com.desafio.estoque.dto.Sessao;
import com.desafio.estoque.dto.UsuarioResposta;
import com.desafio.estoque.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Autenticação", description = "Login e dados do usuário logado.")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/login")
    @SecurityRequirements // rota pública: não exige token
    @Operation(summary = "Entrar (obter token)",
            description = "Troca usuário e senha por um token válido por 8 horas.")
    public Sessao entrar(@Valid @RequestBody Credenciais credenciais) {
        return auth.entrar(credenciais);
    }

    @GetMapping("/eu")
    @Operation(summary = "Usuário logado", description = "Dados do dono do token (a tela usa para saber o papel).")
    public UsuarioResposta eu(@AuthenticationPrincipal Jwt token) {
        return new UsuarioResposta(token.getSubject(), token.getClaimAsString("nome"),
                Papel.valueOf(token.getClaimAsString("papel")));
    }
}
