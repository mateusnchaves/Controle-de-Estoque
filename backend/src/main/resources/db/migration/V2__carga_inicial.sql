-- Carga inicial gerada a partir de dados/*.json (arquivos fornecidos no desafio).

INSERT INTO produtos (id, codigo, nome, categoria, estoque_minimo) VALUES
    (1, 'MED-001', 'Dipirona 500 mg', 'Analgésicos', 40),
    (2, 'MED-002', 'Paracetamol 750 mg', 'Analgésicos', 35),
    (3, 'MED-003', 'Amoxicilina 500 mg', 'Antibióticos', 25),
    (4, 'MED-004', 'Losartana 50 mg', 'Cardiovascular', 30),
    (5, 'MED-005', 'Omeprazol 20 mg', 'Gastrointestinal', 30),
    (6, 'MED-006', 'Soro fisiológico 500 ml', 'Soluções', 20);

INSERT INTO lotes (id, produto_id, codigo, validade, local_estoque, quantidade) VALUES
    (101, 1, 'DIP-A2401', '2027-03-31', 'CENTRAL', 86),
    (102, 1, 'DIP-B2404', '2027-08-31', 'FRACIONADOS', 18),
    (103, 2, 'PAR-C2312', '2027-01-15', 'CENTRAL', 29),
    (104, 3, 'AMX-A2402', '2027-02-28', 'CONTROLADOS', 42),
    (105, 4, 'LOS-D2405', '2028-04-30', 'CENTRAL', 64),
    (106, 5, 'OME-B2403', '2027-06-30', 'CENTRAL', 22),
    (107, 6, 'SOR-A2406', '2027-12-31', 'VOLUMOSOS', 15);

-- Movimentações que vieram no arquivo (datas em UTC).
INSERT INTO movimentacoes (id, lote_id, tipo, quantidade, data_hora, observacao, usuario) VALUES
    (1001, 101, 'ENTRADA', 100, '2026-11-20 13:30:00', 'Recebimento inicial', 'carga inicial'),
    (1002, 101, 'SAIDA', 14, '2026-11-22 15:10:00', 'Separação de pedido', 'carga inicial'),
    (1003, 103, 'ENTRADA', 35, '2026-11-21 10:00:00', 'Recebimento inicial', 'carga inicial'),
    (1004, 103, 'SAIDA', 6, '2026-11-25 17:42:00', 'Separação de pedido', 'carga inicial');

-- Lotes sem histórico no arquivo ganham uma entrada "Saldo inicial", para que a soma
-- das movimentações de cada lote sempre bata com a quantidade atual. A data é a do início
-- do período dos dados (20/11/2026), antes da primeira movimentação real.
INSERT INTO movimentacoes (lote_id, tipo, quantidade, data_hora, observacao, usuario) VALUES
    (102, 'ENTRADA', 18, '2026-11-20 00:00:00', 'Saldo inicial', 'carga inicial'),
    (104, 'ENTRADA', 42, '2026-11-20 00:00:00', 'Saldo inicial', 'carga inicial'),
    (105, 'ENTRADA', 64, '2026-11-20 00:00:00', 'Saldo inicial', 'carga inicial'),
    (106, 'ENTRADA', 22, '2026-11-20 00:00:00', 'Saldo inicial', 'carga inicial'),
    (107, 'ENTRADA', 15, '2026-11-20 00:00:00', 'Saldo inicial', 'carga inicial');
