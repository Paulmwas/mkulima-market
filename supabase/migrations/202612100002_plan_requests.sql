-- Users apply for a plan from the dashboard; an admin approves or rejects the request.
CREATE TABLE IF NOT EXISTS plan_requests (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  amount INTEGER NOT NULL,
  payment_ref TEXT,
  note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_plan_requests_user ON plan_requests(user_id, id);
