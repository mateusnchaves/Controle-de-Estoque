package com.desafio.estoque.exception;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import tools.jackson.databind.exc.MismatchedInputException;

/**
 * Transforma qualquer erro no formato único da API, com mensagem em português.
 * 400 = requisição mal formada, 404 = não encontrado, 409 = conflito com a regra de saldo,
 * 422 = dados inválidos, 500 = erro inesperado (detalhe só no log).
 */
@RestControllerAdvice
public class TratadorDeErros {

    private static final Logger log = LoggerFactory.getLogger(TratadorDeErros.class);

    @ExceptionHandler(RegraDeNegocioException.class)
    ResponseEntity<ErroResposta> regraDeNegocio(RegraDeNegocioException e) {
        return ResponseEntity.status(e.getStatus()).body(new ErroResposta(e.getMessage()));
    }

    /** Corpo JSON com campos inválidos (@Valid). */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErroResposta> corpoInvalido(MethodArgumentNotValidException e) {
        Map<String, String> campos = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors()
                .forEach(erro -> campos.putIfAbsent(erro.getField(), MensagensDeCampo.para(erro.getField())));
        return invalido(campos);
    }

    /** JSON quebrado (400) ou campo com tipo errado, como "5" ou 2.5 na quantidade (422). */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErroResposta> corpoIlegivel(HttpMessageNotReadableException e) {
        if (e.getCause() instanceof MismatchedInputException tipoErrado && !tipoErrado.getPath().isEmpty()) {
            String campo = tipoErrado.getPath().getLast().getPropertyName();
            return invalido(Map.of(campo, MensagensDeCampo.para(campo)));
        }
        return ResponseEntity.badRequest().body(new ErroResposta("O corpo da requisição não é um JSON válido."));
    }

    /** Parâmetro de URL com tipo errado, como local=XYZ ou de=30/11/2026. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ErroResposta> parametroComTipoErrado(MethodArgumentTypeMismatchException e) {
        return invalido(Map.of(e.getName(), MensagensDeCampo.para(e.getName())));
    }

    /** Parâmetro de URL fora do intervalo (@Min, @Max...). */
    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<ErroResposta> parametroInvalido(HandlerMethodValidationException e) {
        Map<String, String> campos = new LinkedHashMap<>();
        e.getParameterValidationResults().forEach(resultado -> {
            String campo = resultado.getMethodParameter().getParameterName();
            campos.putIfAbsent(campo, MensagensDeCampo.para(campo));
        });
        return invalido(campos);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    ResponseEntity<ErroResposta> parametroAusente(MissingServletRequestParameterException e) {
        return invalido(Map.of(e.getParameterName(), MensagensDeCampo.para(e.getParameterName())));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ErroResposta> naoEncontrado(NoResourceFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErroResposta("Endereço não encontrado."));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ErroResposta> metodoNaoPermitido(HttpRequestMethodNotSupportedException e) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).body(new ErroResposta("Método não permitido."));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ErroResposta> inesperado(Exception e) {
        log.error("Erro inesperado", e);
        return ResponseEntity.internalServerError()
                .body(new ErroResposta("Ocorreu um erro inesperado no servidor. Tente novamente."));
    }

    private static ResponseEntity<ErroResposta> invalido(Map<String, String> campos) {
        String primeira = campos.values().iterator().next();
        return ResponseEntity.unprocessableContent().body(new ErroResposta(primeira, campos));
    }
}
