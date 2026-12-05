package com.desafio.estoque.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

/** Respostas 401 e 403 no mesmo formato de erro do resto da API, em português. */
@Component
public class RespostasDeSeguranca implements AuthenticationEntryPoint, AccessDeniedHandler {

    /** 401: sem token, token expirado ou token inválido. */
    @Override
    public void commence(HttpServletRequest requisicao, HttpServletResponse resposta, AuthenticationException erro)
            throws IOException {
        resposta.setHeader("WWW-Authenticate", "Bearer");
        escrever(resposta, HttpServletResponse.SC_UNAUTHORIZED, mensagemDe(erro));
    }

    /** 403: logado, mas o papel não permite (ex.: CONSULTA tentando movimentar). */
    @Override
    public void handle(HttpServletRequest requisicao, HttpServletResponse resposta, AccessDeniedException erro)
            throws IOException {
        escrever(resposta, HttpServletResponse.SC_FORBIDDEN,
                "Seu perfil é somente de consulta: você pode ver o estoque, mas não registrar movimentações.");
    }

    private static String mensagemDe(AuthenticationException erro) {
        if (erro instanceof OAuth2AuthenticationException tokenRecusado) {
            String descricao = tokenRecusado.getError().getDescription();
            return descricao != null && descricao.contains("expired")
                    ? "Sua sessão expirou. Entre novamente."
                    : "Sessão inválida. Entre novamente.";
        }
        return "Faça login para continuar.";
    }

    private static void escrever(HttpServletResponse resposta, int status, String mensagem) throws IOException {
        resposta.setStatus(status);
        resposta.setContentType(MediaType.APPLICATION_JSON_VALUE);
        resposta.setCharacterEncoding(StandardCharsets.UTF_8.name());
        // mensagens fixas, sem aspas: dá para montar o JSON direto
        resposta.getWriter().write("{\"erro\":\"" + mensagem + "\"}");
    }
}
