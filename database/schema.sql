
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS bids (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    business_name TEXT NOT NULL,
    website TEXT NOT NULL,

    bid_amount INTEGER NOT NULL
        CHECK (bid_amount > 0),

    payer_name TEXT NOT NULL,

    transaction_id TEXT NOT NULL UNIQUE,

    payment_proof_key TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'rejected')),

    bid_date TEXT NOT NULL,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    verified_at TEXT,

    admin_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_bids_status
ON bids(status);

CREATE INDEX IF NOT EXISTS idx_bids_date
ON bids(bid_date);

CREATE INDEX IF NOT EXISTS idx_bids_amount
ON bids(bid_amount DESC);

CREATE TABLE IF NOT EXISTS daily_winners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    bid_id INTEGER NOT NULL,

    business_name TEXT NOT NULL,

    bid_amount INTEGER NOT NULL,

    winner_date TEXT NOT NULL UNIQUE,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (bid_id) REFERENCES bids(id)
);

CREATE INDEX IF NOT EXISTS idx_daily_winners_date
ON daily_winners(winner_date DESC);
