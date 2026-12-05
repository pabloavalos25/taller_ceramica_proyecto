CREATE TABLE workshop_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key uuid NOT NULL UNIQUE,
  expense_date date NOT NULL,
  concept text NOT NULL CHECK (length(btrim(concept)) BETWEEN 1 AND 200),
  detail text NOT NULL DEFAULT '' CHECK (length(detail) <= 2000),
  amount_cents bigint NOT NULL CHECK (amount_cents >= 0),
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workshop_expenses_date_idx ON workshop_expenses (expense_date DESC, created_at DESC);
