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
