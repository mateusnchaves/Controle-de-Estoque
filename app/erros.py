"""Tradução dos erros para um formato único em português: {"erro": "...", "campos": {...}}."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.estoque import LoteNaoEncontrado, PeriodoInvalido, SaldoInsuficiente

MENSAGENS_POR_CAMPO = {
    "lote_id": "Selecione um lote válido.",
    "login": "Informe o usuário.",
    "senha": "Informe a senha.",
    "tipo": "Informe o tipo da movimentação: ENTRADA ou SAIDA.",
    "quantidade": "A quantidade deve ser um número inteiro maior que zero.",
    "observacao": "A observação pode ter no máximo 200 caracteres.",
    "dias": "O prazo deve ser um número inteiro de dias entre 1 e 3650.",
    "limite": "O limite deve ser um número inteiro entre 1 e 100.",
    "deslocamento": "O deslocamento deve ser um número inteiro maior ou igual a zero.",
    "de": "Informe a data inicial no formato AAAA-MM-DD.",
    "ate": "Informe a data final no formato AAAA-MM-DD.",
}


def _resposta(status: int, erro: str, campos: dict | None = None) -> JSONResponse:
    corpo = {"erro": erro}
    if campos:
        corpo["campos"] = campos
    return JSONResponse(status_code=status, content=corpo)


async def erro_de_validacao(request: Request, exc: RequestValidationError):
    campos: dict[str, str] = {}
    for erro in exc.errors():
        if erro["type"] == "json_invalid":
            return _resposta(400, "O corpo da requisição não é um JSON válido.")
        campo = str(erro["loc"][-1]) if erro["loc"] else "geral"
        campos.setdefault(campo, MENSAGENS_POR_CAMPO.get(campo, "Valor inválido."))

    if campos.keys() == {"body"}:  # corpo ausente ou não é um objeto
        return _resposta(400, "Envie os dados da requisição em JSON.")

    primeira_mensagem = next(iter(campos.values()))
    return _resposta(422, primeira_mensagem, campos)


async def erro_http(request: Request, exc: HTTPException):
    traducoes = {404: "Endereço não encontrado.", 405: "Método não permitido."}
    return _resposta(exc.status_code, traducoes.get(exc.status_code, str(exc.detail)))


async def lote_nao_encontrado(request: Request, exc: LoteNaoEncontrado):
    return _resposta(404, str(exc))


async def saldo_insuficiente(request: Request, exc: SaldoInsuficiente):
    return _resposta(409, str(exc))


async def periodo_invalido(request: Request, exc: PeriodoInvalido):
    return _resposta(400, str(exc))


async def erro_inesperado(request: Request, exc: Exception):
    # O detalhe técnico fica no log do servidor; o usuário recebe uma mensagem compreensível.
    return _resposta(500, "Ocorreu um erro inesperado no servidor. Tente novamente.")


def registrar_tratadores(app: FastAPI) -> None:
    app.add_exception_handler(Exception, erro_inesperado)
    app.add_exception_handler(RequestValidationError, erro_de_validacao)
    app.add_exception_handler(HTTPException, erro_http)
    app.add_exception_handler(LoteNaoEncontrado, lote_nao_encontrado)
    app.add_exception_handler(SaldoInsuficiente, saldo_insuficiente)
    app.add_exception_handler(PeriodoInvalido, periodo_invalido)
