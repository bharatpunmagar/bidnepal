
CREATE TABLE IF NOT EXISTS bids (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_name TEXT NOT NULL,
    website TEXT NOT NULL,
    bid_amount INTEGER NOT NULL,
    payer_name TEXT NOT NULL,
    transaction_id TEXT NOT NULL UNIQUE,
    payment_proof_key TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'rejected')),
    bid_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_at TEXT
);

CREATE TABLE IF NOT EXISTS daily_winners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_name TEXT NOT NULL,
    website TEXT,
    winning_amount INTEGER NOT NULL,
    winner_date TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bids_status
ON bids(status);

CREATE INDEX IF NOT EXISTS idx_bids_date_amount
ON bids(bid_date, bid_amount DESC);
