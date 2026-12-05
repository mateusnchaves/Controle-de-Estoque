package com.desafio.estoque.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Relógio no fuso de São Paulo. As regras pedem "hoje" a ele, e não a LocalDate.now(),
 * para que os testes possam fixar a data e o dia não vire às 21h por causa do UTC.
 */
@Configuration
public class RelogioConfig {

    @Bean
    Clock relogio(EstoqueProperties propriedades) {
        return Clock.system(propriedades.fuso());
    }
}
