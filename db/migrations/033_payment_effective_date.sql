CREATE TABLE payment_fee_recalculations (
  payment_id uuid NOT NULL REFERENCES payments(id),
  charge_id uuid NOT NULL REFERENCES charges(id),
  previous_cents bigint NOT NULL CHECK (previous_cents >= 0),
  new_cents bigint NOT NULL CHECK (new_cents >= 0),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(payment_id, charge_id)
);
ALTER TABLE fee_tier_events DROP CONSTRAINT fee_tier_events_charge_id_new_cents_key;
