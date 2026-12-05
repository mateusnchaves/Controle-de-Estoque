package com.desafio.estoque;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.ResultActions;

class AutenticacaoTest extends TesteDeIntegracao {

    static final String SAIDA = """
            {"loteId": 102, "tipo": "SAIDA", "quantidade": 1}""";

    @Autowired
    JwtEncoder codificador;

    ResultActions entrar(String login, String senha) throws Exception {
        return semLogin.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"login\": \"%s\", \"senha\": \"%s\"}".formatted(login, senha)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/produtos", "/api/locais", "/api/movimentacoes", "/api/indicadores",
            "/api/alertas/vencimento", "/api/alertas/estoque-minimo", "/api/auth/eu"})
    void semLoginTodaRotaDaApiResponde401(String rota) throws Exception {
        semLogin.perform(get(rota))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.erro").value("Faça login para continuar."));
    }

    @Test
    void semLoginNaoMovimenta() throws Exception {
        semLogin.perform(post("/api/movimentacoes").contentType(MediaType.APPLICATION_JSON).content(SAIDA))
                .andExpect(status().isUnauthorized());
        assertThat(saldoDoLote(102)).isEqualTo(18);
    }

    @Test
    void documentacaoEHealthCheckSaoPublicos() throws Exception {
        semLogin.perform(get("/api-docs")).andExpect(status().isOk());
        semLogin.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void loginDevolveTokenEUsuario() throws Exception {
        entrar("consulta", SENHAS.get("consulta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.usuario.login").value("consulta"))
                .andExpect(jsonPath("$.usuario.nome").value("Consulta de demonstração"))
                .andExpect(jsonPath("$.usuario.papel").value("CONSULTA"));
    }

    @ParameterizedTest
    @CsvSource({"operador, errada", "ninguem, qualquer"})
    void loginComDadosErradosResponde401SemDizerQualErrou(String login, String senha) throws Exception {
        entrar(login, senha)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.erro").value("Usuário ou senha incorretos."));
    }

    @Test
    void loginSemSenhaEErroDeValidacao() throws Exception {
        entrar("operador", "")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.erro").value("Informe a senha."));
    }

    @Test
    void euDevolveODonoDoToken() throws Exception {
        mvc.perform(get("/api/auth/eu"))
                .andExpect(jsonPath("$.login").value("operador"))
                .andExpect(jsonPath("$.papel").value("OPERADOR"));
    }

    @Test
    void consultaLeMasNaoMovimenta() throws Exception {
        var consulta = logadoComo("consulta");
        consulta.perform(get("/api/produtos")).andExpect(status().isOk());

        consulta.perform(post("/api/movimentacoes").contentType(MediaType.APPLICATION_JSON).content(SAIDA))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.erro").value(
                        "Seu perfil é somente de consulta: você pode ver o estoque, mas não registrar movimentações."));
        assertThat(saldoDoLote(102)).isEqualTo(18);
    }

    @Test
    void operadorMovimentaEFicaRegistradoComoAutor() throws Exception {
        mvc.perform(post("/api/movimentacoes").contentType(MediaType.APPLICATION_JSON).content(SAIDA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.usuario").value("operador"));
    }

    @Test
    void tokenExpiradoResponde401() throws Exception {
        Instant ontem = Instant.now().minusSeconds(24 * 3600);
        JwtClaimsSet dados = JwtClaimsSet.builder().subject("operador").claim("papel", "OPERADOR")
                .issuedAt(ontem).expiresAt(ontem.plusSeconds(3600)).build();
        String vencido = codificador.encode(
                JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), dados)).getTokenValue();

        semLogin.perform(get("/api/produtos").header(HttpHeaders.AUTHORIZATION, "Bearer " + vencido))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.erro").value("Sua sessão expirou. Entre novamente."));
    }

    @Test
    void tokenAdulteradoResponde401() throws Exception {
        String token = token("operador");
        String adulterado = token.substring(0, token.length() - 4) + (token.endsWith("AAAA") ? "BBBB" : "AAAA");

        semLogin.perform(get("/api/produtos").header(HttpHeaders.AUTHORIZATION, "Bearer " + adulterado))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.erro").value("Sessão inválida. Entre novamente."));
    }

    @Test
    void senhaNuncaEGravadaEmTexto() {
        var hashes = jdbc.queryForList("SELECT senha_hash FROM usuarios", String.class);
        assertThat(hashes).hasSize(2).allSatisfy(hash -> {
            assertThat(hash).startsWith("$2a$"); // BCrypt
            assertThat(hash).doesNotContain(SENHAS.get("operador"), SENHAS.get("consulta"));
        });
    }
}
