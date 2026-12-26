-- FILI — Module 9 Personal AI Fitness Coach Tables
-- Builds incrementally on migrations 0001–0006.
-- Security: Row Level Security (RLS) is enabled on every table.
-- Strict user isolation: one user can never view or modify another user's conversations.

-- 1. Coach Conversations
create table if not exists public.coach_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 1 and char_length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coach_conversations_user_updated_idx
  on public.coach_conversations (user_id, updated_at desc);

drop trigger if exists coach_conversations_set_updated_at on public.coach_conversations;
create trigger coach_conversations_set_updated_at
  before update on public.coach_conversations
  for each row execute function public.set_updated_at();

-- 2. Coach Messages
create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.coach_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(trim(content)) >= 1 and char_length(content) <= 4000),
  category text check (category is null or category in ('general', 'nutrition', 'workout', 'progress', 'substitution', 'safety_referral')),
  safety_flag boolean not null default false,
  professional_referral text check (professional_referral is null or char_length(professional_referral) <= 600),
  actionable_tips text[] not null default '{}',
  used_context text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists coach_messages_conv_created_idx
  on public.coach_messages (conversation_id, created_at asc);
create index if not exists coach_messages_user_idx
  on public.coach_messages (user_id, created_at desc);

-- Enable Row Level Security
alter table public.coach_conversations enable row level security;
alter table public.coach_messages enable row level security;

-- RLS policies: coach_conversations
drop policy if exists "Users manage own coach conversations" on public.coach_conversations;
create policy "Users manage own coach conversations"
  on public.coach_conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: coach_messages (verify both row owner AND parent conversation owner)
drop policy if exists "Users manage own coach messages" on public.coach_messages;
create policy "Users manage own coach messages"
  on public.coach_messages for all
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.coach_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.coach_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );
