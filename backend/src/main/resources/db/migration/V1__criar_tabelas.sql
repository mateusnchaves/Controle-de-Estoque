-- Estrutura do controle de estoque (MySQL 8).
-- As regras de integridade ficam no banco: CHECKs, UNIQUEs e chaves estrangeiras.
-- O collation utf8mb4_0900_ai_ci (sem diferenciar maiúsculas nem acentos) é explícito em cada
-- tabela para a busca funcionar igual em qualquer servidor compatível com MySQL.

CREATE TABLE produtos (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    codigo         VARCHAR(20)  NOT NULL,
    nome           VARCHAR(120) NOT NULL,
    categoria      VARCHAR(60)  NOT NULL,
    estoque_minimo INT          NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_produtos_codigo UNIQUE (codigo),
    CONSTRAINT ck_produtos_estoque_minimo CHECK (estoque_minimo >= 0)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE lotes (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    produto_id    BIGINT      NOT NULL,
    codigo        VARCHAR(30) NOT NULL,
    validade      DATE        NOT NULL,
    local_estoque VARCHAR(20) NOT NULL,
    quantidade    INT         NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_lotes_produto FOREIGN KEY (produto_id) REFERENCES produtos (id),
    CONSTRAINT uk_lotes_produto_codigo_local UNIQUE (produto_id, codigo, local_estoque),
    CONSTRAINT ck_lotes_quantidade CHECK (quantidade >= 0),
    CONSTRAINT ck_lotes_local CHECK (local_estoque IN ('CENTRAL', 'FRACIONADOS', 'CONTROLADOS', 'VOLUMOSOS'))
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE movimentacoes (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    lote_id    BIGINT       NOT NULL,
    tipo       VARCHAR(10)  NOT NULL,
    quantidade INT          NOT NULL,
    data_hora  DATETIME(6)  NOT NULL,            -- sempre em UTC
    observacao VARCHAR(200) NOT NULL DEFAULT '',
    usuario    VARCHAR(50)  NOT NULL,            -- login de quem registrou
    PRIMARY KEY (id),
    CONSTRAINT fk_movimentacoes_lote FOREIGN KEY (lote_id) REFERENCES lotes (id),
    CONSTRAINT ck_movimentacoes_tipo CHECK (tipo IN ('ENTRADA', 'SAIDA')),
    CONSTRAINT ck_movimentacoes_quantidade CHECK (quantidade > 0)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE INDEX idx_movimentacoes_data_hora ON movimentacoes (data_hora);

CREATE TABLE usuarios (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    login      VARCHAR(50)  NOT NULL,
    nome       VARCHAR(100) NOT NULL,
    papel      VARCHAR(20)  NOT NULL,
    senha_hash VARCHAR(100) NOT NULL,                -- BCrypt; a senha nunca é gravada
    PRIMARY KEY (id),
    CONSTRAINT uk_usuarios_login UNIQUE (login),
    CONSTRAINT ck_usuarios_papel CHECK (papel IN ('OPERADOR', 'CONSULTA'))
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
