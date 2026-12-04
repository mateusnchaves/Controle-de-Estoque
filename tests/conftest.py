import pytest
from fastapi.testclient import TestClient

from app.database import conectar, iniciar_banco, obter_conexao
from app.main import app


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
def cliente(caminho_banco):
    """Cliente HTTP da API apontando para o banco de teste."""

    def conexao_de_teste():
        conexao = conectar(caminho_banco)
        try:
            yield conexao
        finally:
            conexao.close()

    app.dependency_overrides[obter_conexao] = conexao_de_teste
    yield TestClient(app)
    app.dependency_overrides.clear()
