package com.desafio.estoque;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.mysql.MySQLContainer;

/**
 * Sobe um MySQL 8.4 em container para os testes. O Spring aponta o datasource para ele
 * automaticamente (@ServiceConnection) e o Flyway cria as tabelas e a carga inicial.
 */
@TestConfiguration(proxyBeanMethods = false)
public class MySqlDeTeste {

    @Bean
    @ServiceConnection
    MySQLContainer mysql() {
        return new MySQLContainer("mysql:8.4");
    }
}
