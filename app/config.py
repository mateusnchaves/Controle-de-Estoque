"""Configuração vinda de variáveis de ambiente.

Se existir um arquivo `.env` na raiz do projeto, ele é lido primeiro. Variáveis já
definidas no sistema (ou pelo Docker) têm prioridade sobre o arquivo.
"""

import logging
import os
import secrets
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
log = logging.getLogger("estoque")


def _carregar_arquivo_env(caminho: Path) -> None:
    """Leitor mínimo de .env: linhas CHAVE=valor; # inicia comentário."""
    if not caminho.exists():
        return
    for linha in caminho.read_text(encoding="utf-8-sig").splitlines():  # -sig ignora BOM
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        chave, valor = linha.split("=", 1)
        os.environ.setdefault(chave.strip(), valor.strip().strip('"').strip("'"))


_carregar_arquivo_env(RAIZ / ".env")

PASTA_DADOS = RAIZ / "dados"
CAMINHO_BANCO = Path(os.getenv("ESTOQUE_DB", RAIZ / "estoque.db"))

# Senhas dos usuários de demonstração (nunca ficam no repositório)
SENHA_OPERADOR = os.getenv("ESTOQUE_SENHA_OPERADOR")
SENHA_CONSULTA = os.getenv("ESTOQUE_SENHA_CONSULTA")

# Chave que assina os tokens. Sem ela, gera uma aleatória: funciona, mas os
# tokens deixam de valer sempre que o servidor reinicia.
SEGREDO_JWT = os.getenv("ESTOQUE_JWT_SEGREDO")
if not SEGREDO_JWT:
    SEGREDO_JWT = secrets.token_urlsafe(32)
    log.warning("ESTOQUE_JWT_SEGREDO não definido: usando uma chave temporária.")
