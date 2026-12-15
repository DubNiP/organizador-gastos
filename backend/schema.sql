CREATE TABLE IF NOT EXISTS importacoes (
    id INTEGER PRIMARY KEY,
    nome_arquivo TEXT NOT NULL,
    hash_arquivo TEXT
);

CREATE TABLE IF NOT EXISTS gastos (
    id INTEGER PRIMARY KEY,
    importacao_id INTEGER NOT NULL REFERENCES importacoes(id),
    data TEXT NOT NULL,
    valor_em_centavos INTEGER NOT NULL,
    descricao TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'Sem categoria'
);

CREATE TABLE IF NOT EXISTS avisos_importacao (
    id INTEGER PRIMARY KEY,
    importacao_id INTEGER NOT NULL REFERENCES importacoes(id),
    numero_linha INTEGER NOT NULL,
    motivo TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_importacoes_hash
ON importacoes(hash_arquivo);

CREATE INDEX IF NOT EXISTS idx_gastos_importacao ON gastos(importacao_id);
CREATE INDEX IF NOT EXISTS idx_avisos_importacao ON avisos_importacao(importacao_id);
CREATE INDEX IF NOT EXISTS idx_gastos_mes ON gastos(substr(data, 1, 7));

CREATE TABLE IF NOT EXISTS importacoes_arquivadas (
    importacao_id INTEGER PRIMARY KEY REFERENCES importacoes(id),
    arquivada_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE VIEW IF NOT EXISTS gastos_ativos AS
SELECT gastos.*
FROM gastos
WHERE importacao_id NOT IN (SELECT importacao_id FROM importacoes_arquivadas);
