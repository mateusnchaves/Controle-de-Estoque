FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ESTOQUE_DB=/data/estoque.db

WORKDIR /app

# Dependências primeiro: a camada fica em cache enquanto o requirements não mudar
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY dados ./dados

# Roda sem root; /data guarda o banco (montado como volume no compose)
RUN useradd --create-home estoque && mkdir -p /data && chown estoque /data
USER estoque

EXPOSE 8000
# PORT permite que serviços de hospedagem escolham a porta; localmente é 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
