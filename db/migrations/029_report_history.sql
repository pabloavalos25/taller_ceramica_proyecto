CREATE TABLE report_history (
  user_id uuid NOT NULL REFERENCES admin_profiles(user_id),
  report_id uuid NOT NULL,
  sender_name text NOT NULL CHECK (length(sender_name) BETWEEN 1 AND 200),
  report_type text NOT NULL CHECK (report_type IN ('problem','suggestion')),
  section text NOT NULL CHECK (section IN ('inicio','alumnas','cuotas','hornos','materiales','pagos','borradores','reportes','configuracion','otra')),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  PRIMARY KEY (user_id,report_id)
);
CREATE INDEX report_history_user_sent ON report_history (user_id,sent_at DESC,report_id DESC) WHERE sent_at IS NOT NULL;
