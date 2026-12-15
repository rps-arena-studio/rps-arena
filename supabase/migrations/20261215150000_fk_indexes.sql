-- Index sur les clés étrangères signalées par l'outil d'audit de Supabase
-- (accélère les suppressions en cascade et les jointures).
create index if not exists challenges_match_idx on public.challenges (match_id);
create index if not exists friendships_requester_idx on public.friendships (requester);
create index if not exists matches_season_idx on public.matches (season);
