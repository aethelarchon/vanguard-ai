create table if not exists leads (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
-- RLS on with no policies: only the server's service role key can access
alter table leads enable row level security;
