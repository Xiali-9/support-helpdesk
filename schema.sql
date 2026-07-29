-- ── Inspiration Technologies Support Portal ──────────────────

-- Configurable ticket categories (managed by admin)
CREATE TABLE IF NOT EXISTS support_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Insert default categories
INSERT INTO support_categories (name, description, sort_order) VALUES
  ('Bug / Feature Not Working', 'A feature is broken or not behaving as expected', 1),
  ('Performance Issue', 'The portal is slow or unresponsive', 2),
  ('Integration Issue', 'CRM, email, or third-party integration problem', 3),
  ('Access / Login Problem', 'Cannot log in or access the admin workspace', 4),
  ('Data / Content Issue', 'Data is missing, incorrect, or not saving', 5),
  ('General Question', 'Questions about how to use the platform', 6)
ON CONFLICT DO NOTHING;

-- Support tickets
CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT UNIQUE NOT NULL, -- e.g. IT-2026-0001
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_company TEXT,
  portal_url TEXT,               -- which portal deployment is affected
  category_id UUID REFERENCES support_categories(id),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT DEFAULT 'normal', -- low | normal | high | critical
  status TEXT DEFAULT 'open',    -- open | in_progress | waiting_client | resolved | closed
  assigned_to UUID REFERENCES auth.users(id),
  attachment_paths JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  first_response_at TIMESTAMPTZ
);

-- Ticket replies / thread
CREATE TABLE IF NOT EXISTS support_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_type TEXT NOT NULL,     -- 'client' | 'agent'
  author_name TEXT,
  author_email TEXT,
  message TEXT NOT NULL,
  is_internal_note BOOLEAN DEFAULT false,  -- internal notes not sent to client
  attachment_paths JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_replies_ticket ON support_replies(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_reference ON support_tickets(reference);

-- Auto-generate reference number
CREATE OR REPLACE FUNCTION generate_ticket_reference()
RETURNS TRIGGER AS $$
DECLARE
  year_str TEXT := to_char(NOW(), 'YYYY');
  seq_num INTEGER;
  ref TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SPLIT_PART(reference, '-', 3) AS INTEGER)), 0) + 1
  INTO seq_num
  FROM support_tickets
  WHERE reference LIKE 'IT-' || year_str || '-%';

  ref := 'IT-' || year_str || '-' || LPAD(seq_num::TEXT, 4, '0');
  NEW.reference := ref;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_ticket_reference
  BEFORE INSERT ON support_tickets
  FOR EACH ROW
  WHEN (NEW.reference IS NULL OR NEW.reference = '')
  EXECUTE FUNCTION generate_ticket_reference();

-- Update updated_at on ticket changes
CREATE OR REPLACE FUNCTION update_ticket_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ticket_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION update_ticket_timestamp();

-- RLS
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_categories ENABLE ROW LEVEL SECURITY;

-- Categories: public read, authenticated write
CREATE POLICY "Public read categories" ON support_categories FOR SELECT USING (true);
CREATE POLICY "Admins manage categories" ON support_categories FOR ALL USING (auth.role() = 'authenticated');

-- Tickets: service role full access (public submit via Edge Function)
CREATE POLICY "Authenticated read all tickets" ON support_tickets FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated update tickets" ON support_tickets FOR UPDATE USING (auth.role() = 'authenticated');
CREATE POLICY "Service role full ticket access" ON support_tickets FOR ALL USING (auth.role() = 'service_role');

-- Replies: authenticated read all, service role write
CREATE POLICY "Authenticated read replies" ON support_replies FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Service role full reply access" ON support_replies FOR ALL USING (auth.role() = 'service_role');

-- Storage bucket for ticket attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('support-attachments', 'support-attachments', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public upload attachments" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'support-attachments');

CREATE POLICY "Authenticated read attachments" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'support-attachments');

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE support_tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE support_replies;
