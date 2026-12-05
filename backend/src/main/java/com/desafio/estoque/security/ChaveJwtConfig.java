package com.desafio.estoque.security;

import com.desafio.estoque.config.EstoqueProperties;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/** Chave HS256 que assina e confere os tokens. Vem de ESTOQUE_JWT_SEGREDO. */
@Configuration
public class ChaveJwtConfig {

    private static final Logger log = LoggerFactory.getLogger(ChaveJwtConfig.class);

    @Bean
    SecretKey chaveJwt(EstoqueProperties propriedades) {
        String segredo = propriedades.jwt().segredo();
        byte[] bytes;
        if (segredo == null || segredo.isBlank()) {
            // funciona, mas os logins caem sempre que a aplicação reinicia
            log.warn("ESTOQUE_JWT_SEGREDO não definido: usando uma chave temporária.");
            bytes = new byte[32];
            new SecureRandom().nextBytes(bytes);
        } else {
            bytes = segredo.getBytes(StandardCharsets.UTF_8);
            if (bytes.length < 32) {
                throw new IllegalStateException("ESTOQUE_JWT_SEGREDO precisa ter pelo menos 32 caracteres.");
            }
        }
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    JwtEncoder codificadorJwt(SecretKey chave) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(chave));
    }

    @Bean
    JwtDecoder decodificadorJwt(SecretKey chave) {
        return NimbusJwtDecoder.withSecretKey(chave).macAlgorithm(MacAlgorithm.HS256).build();
    }
}
