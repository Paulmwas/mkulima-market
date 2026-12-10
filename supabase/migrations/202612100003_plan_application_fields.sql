-- Details collected by the plan application form.
ALTER TABLE plan_requests ADD COLUMN IF NOT EXISTS contact_name TEXT;
ALTER TABLE plan_requests ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE plan_requests ADD COLUMN IF NOT EXISTS business_name TEXT;
ALTER TABLE plan_requests ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE plan_requests ADD COLUMN IF NOT EXISTS details TEXT;
