package com.desafio.estoque.exception;

import java.util.Map;

/** Mensagens em português para cada campo, usadas nos erros de validação. */
final class MensagensDeCampo {

    private static final Map<String, String> MENSAGENS = Map.ofEntries(
            Map.entry("loteId", "Selecione um lote válido."),
            Map.entry("tipo", "Informe o tipo da movimentação: ENTRADA ou SAIDA."),
            Map.entry("quantidade", "A quantidade deve ser um número inteiro maior que zero."),
            Map.entry("observacao", "A observação pode ter no máximo 200 caracteres."),
            Map.entry("local", "Local inválido. Use CENTRAL, FRACIONADOS, CONTROLADOS ou VOLUMOSOS."),
            Map.entry("dias", "O prazo deve ser um número inteiro de dias entre 1 e 3650."),
            Map.entry("de", "Informe a data inicial no formato AAAA-MM-DD."),
            Map.entry("ate", "Informe a data final no formato AAAA-MM-DD."),
            Map.entry("pagina", "A página deve ser um número inteiro maior ou igual a zero."),
            Map.entry("tamanho", "O tamanho da página deve ser um número inteiro entre 1 e 100."),
            Map.entry("login", "Informe o usuário."),
            Map.entry("senha", "Informe a senha."));

    private MensagensDeCampo() {
    }

    static String para(String campo) {
        return MENSAGENS.getOrDefault(campo, "Valor inválido.");
    }
}
