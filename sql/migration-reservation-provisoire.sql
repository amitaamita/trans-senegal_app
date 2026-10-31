-- Run once on existing databases before deploying the provisional reservation feature.
-- Existing reservations are kept confirmed to preserve their historical seat locks.
ALTER TABLE reservations
    ADD COLUMN IF NOT EXISTS statut_reservation VARCHAR(20) NOT NULL DEFAULT 'CONFIRMEE',
    ADD COLUMN IF NOT EXISTS date_expiration TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_reservations_expiration
    ON reservations(statut_reservation, date_expiration);
