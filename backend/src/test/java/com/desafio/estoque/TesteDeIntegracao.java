package com.desafio.estoque;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.jayway.jsonpath.JsonPath;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Base dos testes de API: sobe a aplicação inteira contra um MySQL real (Testcontainers),
 * com "hoje" fixo. Cada teste roda numa transação desfeita no fim, então um não afeta o outro.
 * {@code mvc} já vem logado como operador; {@code semLogin} não manda token.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({MySqlDeTeste.class, RelogioFixo.class})
@Transactional
public abstract class TesteDeIntegracao {

    public static final Map<String, String> SENHAS = Map.of(
            "operador", "senha-de-teste-operador",
            "consulta", "senha-de-teste-consulta");

    /** Tokens valem 8 horas: um login por usuário basta para a bateria toda. */
    private static final Map<String, String> TOKENS = new ConcurrentHashMap<>();

    @Autowired
    protected MockMvc semLogin;

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    private WebApplicationContext contexto;

    protected MockMvc mvc;

    @BeforeEach
    void entrarComoOperador() throws Exception {
        mvc = logadoComo("operador");
    }

    protected MockMvc logadoComo(String login) throws Exception {
        String token = token(login);
        return MockMvcBuilders.webAppContextSetup(contexto)
                .apply(springSecurity())
                .defaultRequest(get("/").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .build();
    }

    protected String token(String login) throws Exception {
        String existente = TOKENS.get(login);
        if (existente != null) {
            return existente;
        }
        String resposta = semLogin.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"login\": \"%s\", \"senha\": \"%s\"}".formatted(login, SENHAS.get(login))))
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(resposta, "$.token");
        TOKENS.put(login, token);
        return token;
    }

    protected int saldoDoLote(long loteId) {
        return jdbc.queryForObject("SELECT quantidade FROM lotes WHERE id = ?", Integer.class, loteId);
    }
}
