import pytest

from app.database import conectar, iniciar_banco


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
