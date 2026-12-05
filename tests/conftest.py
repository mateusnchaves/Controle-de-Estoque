import os

# Senhas e chave só para os testes. Definidas antes de importar o app,
# que lê a configuração do ambiente ao carregar.
SENHAS = {"operador": "senha-de-teste-operador", "consulta": "senha-de-teste-consulta"}
os.environ["ESTOQUE_SENHA_OPERADOR"] = SENHAS["operador"]
os.environ["ESTOQUE_SENHA_CONSULTA"] = SENHAS["consulta"]
os.environ["ESTOQUE_JWT_SEGREDO"] = "segredo-de-teste-com-tamanho-suficiente-para-hs256"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import conectar, iniciar_banco, obter_conexao  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def caminho_banco(tmp_path):
    """Cada teste ganha um banco novo, já com a carga inicial de dados/."""
    caminho = tmp_path / "teste.db"
    iniciar_banco(caminho)
    return caminho


@pytest.fixture
def conexao(caminho_banco):
    conexao = conectar(caminho_banco)
    yield conexao
    conexao.close()


@pytest.fixture
def cliente_anonimo(caminho_banco):
    """Cliente HTTP da API, sem login, apontando para o banco de teste."""

    def conexao_de_teste():
        conexao = conectar(caminho_banco)
        try:
            yield conexao
        finally:
            conexao.close()

    app.dependency_overrides[obter_conexao] = conexao_de_teste
    yield TestClient(app)
    app.dependency_overrides.clear()


def _logar(cliente: TestClient, login: str) -> TestClient:
    resposta = cliente.post("/api/auth/login", json={"login": login, "senha": SENHAS[login]})
    assert resposta.status_code == 200, resposta.text
    cliente.headers["Authorization"] = f"Bearer {resposta.json()['token']}"
    return cliente


@pytest.fixture
def cliente(cliente_anonimo):
    """Cliente logado como operador (pode tudo)."""
    return _logar(cliente_anonimo, "operador")


@pytest.fixture
def cliente_consulta(cliente_anonimo):
    """Cliente logado com o perfil de consulta (só leitura)."""
    return _logar(cliente_anonimo, "consulta")
