package com.desafio.estoque;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Base dos testes de API: sobe a aplicação inteira contra um MySQL real (Testcontainers),
 * com "hoje" fixo. Cada teste roda numa transação desfeita no fim, então um não afeta o outro.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({MySqlDeTeste.class, RelogioFixo.class})
@Transactional
public abstract class TesteDeIntegracao {

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JdbcTemplate jdbc;

    protected int saldoDoLote(long loteId) {
        return jdbc.queryForObject("SELECT quantidade FROM lotes WHERE id = ?", Integer.class, loteId);
    }
}
