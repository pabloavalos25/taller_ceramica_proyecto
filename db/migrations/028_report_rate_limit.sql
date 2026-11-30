-- One bounded counter per administrator, with a one-hour window.
CREATE TABLE report_rate_limit (
  user_id uuid PRIMARY KEY REFERENCES admin_profiles(user_id),
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 5),
  window_started_at timestamptz NOT NULL DEFAULT now()
);
