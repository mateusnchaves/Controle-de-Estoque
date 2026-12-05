package com.desafio.estoque.service;

import com.desafio.estoque.domain.Usuario;
import com.desafio.estoque.dto.Credenciais;
import com.desafio.estoque.dto.Sessao;
import com.desafio.estoque.dto.UsuarioResposta;
import com.desafio.estoque.exception.CredenciaisInvalidasException;
import com.desafio.estoque.repository.UsuarioRepository;
import com.desafio.estoque.security.TokenService;
import com.desafio.estoque.security.TokenService.TokenGerado;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AuthService {

    private final UsuarioRepository usuarios;
    private final PasswordEncoder codificador;
    private final TokenService tokens;

    public AuthService(UsuarioRepository usuarios, PasswordEncoder codificador, TokenService tokens) {
        this.usuarios = usuarios;
        this.codificador = codificador;
        this.tokens = tokens;
    }

    public Sessao entrar(Credenciais credenciais) {
        Usuario usuario = usuarios.findByLogin(credenciais.login().strip())
                .filter(u -> codificador.matches(credenciais.senha(), u.getSenhaHash()))
                .orElseThrow(CredenciaisInvalidasException::new);
        TokenGerado token = tokens.gerar(usuario);
        return new Sessao(token.token(), "Bearer", token.expiraEm(),
                new UsuarioResposta(usuario.getLogin(), usuario.getNome(), usuario.getPapel()));
    }
}
