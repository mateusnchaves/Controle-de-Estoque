package com.desafio.estoque.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Swagger em /docs, com o botão "Authorize" para colar o token. */
@Configuration
public class DocumentacaoConfig {

    private static final String ESQUEMA = "token";

    @Bean
    OpenAPI documentacao() {
        return new OpenAPI()
                .info(new Info()
                        .title("Controle de Estoque — API")
                        .version("2.0.0")
                        .description("""
                                API para consultar o estoque por **produto, lote e local** e registrar entradas e saídas.

                                **Como testar por aqui:** abra *Autenticação → POST /api/auth/login*, clique em \
                                *Try it out*, envie `operador` ou `consulta` com a senha do `.env`, copie o `token` \
                                e cole no botão **Authorize**.

                                **Erros** têm sempre o formato `{"erro": "mensagem em português"}`; erros de \
                                validação (422) trazem também `campos`.

                                **Datas:** validades e filtros usam `AAAA-MM-DD` e o fuso America/Sao_Paulo; \
                                `dataHora` das movimentações é devolvida em UTC (ISO 8601)."""))
                .components(new Components().addSecuritySchemes(ESQUEMA, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(ESQUEMA));
    }
}
