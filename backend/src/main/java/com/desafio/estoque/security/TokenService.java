package com.desafio.estoque.security;

import com.desafio.estoque.config.EstoqueProperties;
import com.desafio.estoque.domain.Usuario;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/** Gera o token JWT de um usuário: login no "sub", nome e papel como claims. */
@Service
public class TokenService {

    private final JwtEncoder codificador;
    private final Duration validade;

    public TokenService(JwtEncoder codificador, EstoqueProperties propriedades) {
        this.codificador = codificador;
        this.validade = propriedades.jwt().validade();
    }

    public TokenGerado gerar(Usuario usuario) {
        // hora real do sistema (o token expira de verdade), não o relógio das regras de negócio
        Instant agora = Instant.now();
        Instant expiraEm = agora.plus(validade);
        JwtClaimsSet dados = JwtClaimsSet.builder()
                .issuer("estoque-api")
                .subject(usuario.getLogin())
                .claim("nome", usuario.getNome())
                .claim("papel", usuario.getPapel().name())
                .issuedAt(agora)
                .expiresAt(expiraEm)
                .build();
        JwsHeader cabecalho = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = codificador.encode(JwtEncoderParameters.from(cabecalho, dados)).getTokenValue();
        return new TokenGerado(token, expiraEm);
    }

    public record TokenGerado(String token, Instant expiraEm) {
    }
}
