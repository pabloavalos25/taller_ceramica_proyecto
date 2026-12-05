CREATE TABLE workshop_expense_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 expense_id uuid NOT NULL REFERENCES workshop_expenses(id),
 actor_id uuid NOT NULL REFERENCES users(id),
 version integer NOT NULL CHECK(version > 0),
 action text NOT NULL CHECK(action IN ('ADJUST','VOID')),
 old_data jsonb NOT NULL,
 new_data jsonb NOT NULL,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),
 idempotency_key uuid NOT NULL UNIQUE,
 request_fingerprint text NOT NULL CHECK(request_fingerprint ~ '^[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(expense_id,version)
);
CREATE UNIQUE INDEX workshop_expense_one_void ON workshop_expense_events(expense_id) WHERE action='VOID';
