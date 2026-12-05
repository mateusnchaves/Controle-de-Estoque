package com.desafio.estoque;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** Fixa "hoje" em 04/12/2026 (meio-dia em São Paulo) para os alertas não dependerem da data real. */
@TestConfiguration(proxyBeanMethods = false)
public class RelogioFixo {

    public static final ZoneId SAO_PAULO = ZoneId.of("America/Sao_Paulo");

    @Bean
    @Primary
    Clock relogioFixo() {
        return Clock.fixed(Instant.parse("2026-12-04T15:00:00Z"), SAO_PAULO);
    }
}
