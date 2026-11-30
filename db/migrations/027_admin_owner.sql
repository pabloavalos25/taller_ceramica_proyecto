-- Identity is assigned separately using the verified account, never inferred from a name.
CREATE TABLE admin_owner (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  user_id uuid NOT NULL UNIQUE REFERENCES admin_profiles(user_id)
);
