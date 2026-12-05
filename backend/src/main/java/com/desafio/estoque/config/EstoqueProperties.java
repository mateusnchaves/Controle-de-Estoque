package com.desafio.estoque.config;

import java.time.Duration;
import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Configurações do sistema (prefixo "estoque" no application.properties). */
@ConfigurationProperties(prefix = "estoque")
public record EstoqueProperties(
        ZoneId fuso,
        int prazoVencimentoDias,
        Jwt jwt,
        Usuarios usuarios) {

    public record Jwt(String segredo, Duration validade) {
    }

    /** Senhas dos usuários de demonstração; vêm de variáveis de ambiente. */
    public record Usuarios(String senhaOperador, String senhaConsulta) {
    }
}
