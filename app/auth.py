"""Autenticação: senhas com scrypt, tokens JWT e dois papéis.

- operador: consulta tudo e registra movimentações;
- consulta: só consulta.
"""

import hashlib
import hmac
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app import config

ALGORITMO = "HS256"
VALIDADE_TOKEN = timedelta(hours=8)

# (login, nome, papel, senha vinda do ambiente)
USUARIOS_DEMO = [
    ("operador", "Operador de demonstração", "operador", config.SENHA_OPERADOR),
    ("consulta", "Consulta de demonstração", "consulta", config.SENHA_CONSULTA),
]


# ---------- Senhas ----------

def gerar_hash(senha: str) -> str:
    """scrypt com sal aleatório. Guarda 'scrypt$sal$hash' (nunca a senha)."""
    sal = secrets.token_bytes(16)
    resumo = hashlib.scrypt(senha.encode(), salt=sal, n=2**14, r=8, p=1)
    return f"scrypt${sal.hex()}${resumo.hex()}"


def senha_confere(senha: str, hash_salvo: str) -> bool:
    _, sal, resumo = hash_salvo.split("$")
    calculado = hashlib.scrypt(senha.encode(), salt=bytes.fromhex(sal), n=2**14, r=8, p=1)
    return hmac.compare_digest(calculado.hex(), resumo)  # comparação em tempo constante


def criar_usuarios_demo(conexao: sqlite3.Connection) -> None:
    """Cria (ou atualiza a senha de) cada usuário de demonstração que tiver senha no ambiente."""
    with conexao:
        for login, nome, papel, senha in USUARIOS_DEMO:
            if not senha:
                config.log.warning("Senha de '%s' não definida: usuário não criado.", login)
                continue
            conexao.execute(
                """
                INSERT INTO usuarios (login, nome, papel, senha_hash) VALUES (?, ?, ?, ?)
                ON CONFLICT (login) DO UPDATE
                SET nome = excluded.nome, papel = excluded.papel, senha_hash = excluded.senha_hash
                """,
                (login, nome, papel, gerar_hash(senha)),
            )


def autenticar(conexao: sqlite3.Connection, login: str, senha: str) -> dict | None:
    linha = conexao.execute(
        "SELECT login, nome, papel, senha_hash FROM usuarios WHERE login = ?", (login.strip(),)
    ).fetchone()
    if linha is None or not senha_confere(senha, linha["senha_hash"]):
        return None
    return {"login": linha["login"], "nome": linha["nome"], "papel": linha["papel"]}


# ---------- Tokens ----------

def criar_token(usuario: dict, validade: timedelta = VALIDADE_TOKEN) -> str:
    agora = datetime.now(timezone.utc)
    dados = {
        "sub": usuario["login"],
        "nome": usuario["nome"],
        "papel": usuario["papel"],
        "iat": agora,
        "exp": agora + validade,
    }
    return jwt.encode(dados, config.SEGREDO_JWT, algorithm=ALGORITMO)


# auto_error=False: quem responde a falta de token somos nós, em português
esquema_bearer = HTTPBearer(auto_error=False, description="Token obtido em POST /api/auth/login")


def _nao_autenticado(mensagem: str) -> HTTPException:
    return HTTPException(401, mensagem, headers={"WWW-Authenticate": "Bearer"})


def usuario_atual(
    credenciais: HTTPAuthorizationCredentials | None = Depends(esquema_bearer),
) -> dict:
    """Dependência: exige um token válido e devolve o usuário dele."""
    if credenciais is None:
        raise _nao_autenticado("Faça login para continuar.")
    try:
        dados = jwt.decode(credenciais.credentials, config.SEGREDO_JWT, algorithms=[ALGORITMO])
    except jwt.ExpiredSignatureError:
        raise _nao_autenticado("Sua sessão expirou. Entre novamente.")
    except jwt.InvalidTokenError:
        raise _nao_autenticado("Sessão inválida. Entre novamente.")
    return {"login": dados["sub"], "nome": dados["nome"], "papel": dados["papel"]}


def exigir_operador(usuario: dict = Depends(usuario_atual)) -> dict:
    """Dependência: só operadores passam."""
    if usuario["papel"] != "operador":
        raise HTTPException(
            403,
            "Seu perfil é somente de consulta: você pode ver o estoque, "
            "mas não registrar movimentações.",
        )
    return usuario
