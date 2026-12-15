-- RPS Arena : jeu en ligne (comptes, matchmaking, parties arbitrées par le serveur, amis, défis, classement).
--
-- Règles de sécurité :
-- - RLS activé sur toutes les tables. Les tables « privées » (état des parties, file d'attente…) n'ont
--   aucune règle d'accès : seuls la fonction serveur `match` (clé secrète) et les fonctions SQL ci-dessous y touchent.
-- - Les joueurs n'écrivent jamais directement dans les tables : ils passent par des fonctions qui vérifient tout.
-- - Les durées (ms) recopient ONLINE dans src/server/match.ts ; tests/server.test.ts vérifie qu'elles concordent.

-- ============================================================ saisons

create table public.seasons (
  id int primary key,
  name text not null,
  starts_at timestamptz not null
);
insert into public.seasons (id, name, starts_at) values (1, 'Saison 1', '2026-12-01T00:00:00Z');
alter table public.seasons enable row level security;
create policy "saisons lisibles par tous" on public.seasons for select using (true);

create function public.current_season() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select id from public.seasons where starts_at <= now() order by starts_at desc limit 1), 1);
$$;

-- ============================================================ profils

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_À-ÖØ-öø-ÿ-]{3,16}$'),
  avatar_hero text not null default 'colosse' check (avatar_hero in ('colosse', 'assassin', 'druide')),
  avatar_skin text check (char_length(avatar_skin) <= 24),
  frame text check (char_length(frame) <= 24),
  title text check (char_length(title) <= 24),
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));
alter table public.profiles enable row level security;
create policy "profils lisibles par les joueurs connectés" on public.profiles for select to authenticated using (true);

-- ============================================================ cotes (Glicko-2, calculées par la fonction serveur)

create table public.ratings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  season int not null references public.seasons (id),
  mode text not null check (mode in ('ranked', 'quick')),
  rating double precision not null default 1200,
  rd double precision not null default 350,
  vol double precision not null default 0.06,
  games int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  draws int not null default 0,
  last_played_at timestamptz,
  primary key (user_id, season, mode)
);
create index ratings_board_idx on public.ratings (season, mode, rating desc);
alter table public.ratings enable row level security;
create policy "cotes lisibles par les joueurs connectés" on public.ratings for select to authenticated using (true);

-- Ligne de cote d'un joueur pour une saison. Nouvelle saison : la cote précédente est resserrée vers 1200.
create function public._ensure_rating(p_user uuid, p_season int, p_mode text) returns void
language plpgsql security definer set search_path = '' as $$
declare prev_rating double precision; prev_rd double precision;
begin
  if exists (select 1 from public.ratings where user_id = p_user and season = p_season and mode = p_mode) then return; end if;
  select rating, rd into prev_rating, prev_rd from public.ratings
    where user_id = p_user and mode = p_mode and season < p_season order by season desc limit 1;
  insert into public.ratings (user_id, season, mode, rating, rd)
  values (p_user, p_season, p_mode,
          case when prev_rating is null then 1200 else 1200 + (prev_rating - 1200) * 0.5 end,
          case when prev_rd is null then 350 else least(350, prev_rd + 100) end)
  on conflict do nothing;
end $$;

-- ============================================================ parties

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('quick', 'ranked', 'friendly')),
  season int not null references public.seasons (id),
  p0 uuid not null references public.profiles (id) on delete cascade,
  p1 uuid not null references public.profiles (id) on delete cascade,
  hero0 text not null,
  hero1 text not null,
  status text not null default 'active' check (status in ('active', 'finished')),
  phase text not null default 'mulligan' check (phase in ('mulligan', 'rounds', 'over')),
  round int not null default 1,
  started_at timestamptz not null default now(),
  mull_end timestamptz not null,
  r1_at timestamptz,
  forfeit_side smallint check (forfeit_side in (0, 1)),
  outcome text check (outcome in ('p0', 'p1', 'draw')),
  reason text check (reason in ('ko', 'time', 'forfeit')),
  rating_change jsonb,
  finished_at timestamptz,
  check (p0 <> p1)
);
create index matches_p0_idx on public.matches (p0, finished_at desc);
create index matches_p1_idx on public.matches (p1, finished_at desc);
alter table public.matches enable row level security;
create policy "les joueurs voient leurs parties" on public.matches for select to authenticated
  using ((select auth.uid()) in (p0, p1));

-- État complet (mains, pioches, graine) : jamais lisible par les joueurs.
create table public.match_states (
  match_id uuid primary key references public.matches (id) on delete cascade,
  seed bigint not null,
  deck0 text[] not null,
  deck1 text[] not null,
  record jsonb,
  version int not null default 0
);
alter table public.match_states enable row level security;

-- Ce que les joueurs envoient : mulligan (manche 0) et choix de chaque manche.
create table public.match_inputs (
  match_id uuid not null references public.matches (id) on delete cascade,
  round smallint not null,
  side smallint not null check (side in (0, 1)),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (match_id, round, side)
);
alter table public.match_inputs enable row level security;

-- Journal des manches résolues (rejouables plus tard).
create table public.match_rounds (
  match_id uuid not null references public.matches (id) on delete cascade,
  round smallint not null,
  log jsonb not null,
  primary key (match_id, round)
);
alter table public.match_rounds enable row level security;

-- Un joueur ne joue qu'une partie à la fois.
create table public.active_players (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade
);
create index active_players_match_idx on public.active_players (match_id);
alter table public.active_players enable row level security;

create function public._create_match(p_mode text, a uuid, hero_a text, deck_a text[], b uuid, hero_b text, deck_b text[])
returns uuid
language plpgsql security definer set search_path = '' as $$
declare mid uuid; s int := public.current_season(); swap boolean := random() < 0.5;
begin
  if exists (select 1 from public.active_players where user_id in (a, b)) then
    raise exception 'busy' using errcode = 'P0001';
  end if;
  delete from public.queue where user_id in (a, b);
  if p_mode in ('ranked', 'quick') then
    perform public._ensure_rating(a, s, p_mode);
    perform public._ensure_rating(b, s, p_mode);
  end if;
  insert into public.matches (mode, season, p0, p1, hero0, hero1, started_at, mull_end)
  values (p_mode, s,
          case when swap then b else a end, case when swap then a else b end,
          case when swap then hero_b else hero_a end, case when swap then hero_a else hero_b end,
          now(), now() + interval '18500 milliseconds') -- introMs 3500 + mulliganMs 15000
  returning id into mid;
  insert into public.match_states (match_id, seed, deck0, deck1)
  values (mid, floor(random() * 4294967296)::bigint,
          case when swap then deck_b else deck_a end, case when swap then deck_a else deck_b end);
  insert into public.active_players (user_id, match_id) values (a, mid), (b, mid);
  return mid;
end $$;

create function public._side(p_match uuid) returns smallint
language sql stable security definer set search_path = '' as $$
  select case when m.p0 = (select auth.uid()) then 0::smallint when m.p1 = (select auth.uid()) then 1::smallint end
  from public.matches m where m.id = p_match;
$$;

-- Mulligan : index des cartes de la main à remplacer.
create function public.submit_mulligan(p_match uuid, p_replace int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_side smallint := public._side(p_match); m record;
begin
  if v_side is null then raise exception 'not_in_match' using errcode = 'P0001'; end if;
  select * into m from public.matches where id = p_match;
  if m.status <> 'active' or m.phase <> 'mulligan' or now() > m.mull_end + interval '600 milliseconds' then -- graceMs
    raise exception 'too_late' using errcode = 'P0001';
  end if;
  if p_replace is null or cardinality(p_replace) > 5 then raise exception 'bad_input' using errcode = 'P0001'; end if;
  insert into public.match_inputs (match_id, round, side, payload) values (p_match, 0, v_side, to_jsonb(p_replace))
  on conflict (match_id, round, side) do update set payload = excluded.payload, updated_at = now();
end $$;

-- Choix d'une manche (on peut le changer jusqu'à la fin du chrono). Le serveur le revalide entièrement.
create function public.submit_choice(p_match uuid, p_round int, p_choice jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_side smallint := public._side(p_match); m record; t0 timestamptz;
begin
  if v_side is null then raise exception 'not_in_match' using errcode = 'P0001'; end if;
  select * into m from public.matches where id = p_match;
  if m.status <> 'active' or m.phase <> 'rounds' or m.r1_at is null or p_round < m.round or p_round > 15 then
    raise exception 'bad_round' using errcode = 'P0001';
  end if;
  t0 := m.r1_at + (p_round - 1) * interval '12000 milliseconds'; -- roundMs
  if now() < t0 - interval '2 seconds' or now() > t0 + interval '9600 milliseconds' then -- chooseMs 9000 + graceMs 600
    raise exception 'too_late' using errcode = 'P0001';
  end if;
  if p_choice is null or jsonb_typeof(p_choice) <> 'object' or octet_length(p_choice::text) > 400 then
    raise exception 'bad_input' using errcode = 'P0001';
  end if;
  insert into public.match_inputs (match_id, round, side, payload) values (p_match, p_round, v_side, p_choice)
  on conflict (match_id, round, side) do update set payload = excluded.payload, updated_at = now();
end $$;

create function public.forfeit_match(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_side smallint := public._side(p_match);
begin
  if v_side is null then raise exception 'not_in_match' using errcode = 'P0001'; end if;
  update public.matches set forfeit_side = v_side where id = p_match and status = 'active' and forfeit_side is null;
end $$;

-- Enregistrement par la fonction serveur (clé secrète uniquement) : état, manches résolues, fin et cotes,
-- le tout dans une seule transaction. Renvoie false si quelqu'un d'autre a avancé la partie entre-temps.
create function public.match_save(p_match uuid, p_version int, p_record jsonb, p_phase text, p_round int,
                                  p_r1_at timestamptz, p_rounds jsonb, p_finish jsonb)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare r jsonb; m record;
begin
  update public.match_states set record = p_record, version = version + 1
  where match_id = p_match and version = p_version;
  if not found then return false; end if;
  update public.matches set phase = p_phase, round = p_round, r1_at = p_r1_at where id = p_match;
  insert into public.match_rounds (match_id, round, log)
  select p_match, (x ->> 'round')::smallint, x -> 'log' from jsonb_array_elements(coalesce(p_rounds, '[]'::jsonb)) x
  on conflict do nothing;
  if p_finish is not null then
    select * into m from public.matches where id = p_match;
    update public.matches set status = 'finished', phase = 'over', outcome = p_finish ->> 'outcome', reason = p_finish ->> 'reason',
      rating_change = p_finish -> 'ratings', finished_at = now()
    where id = p_match;
    delete from public.active_players where match_id = p_match;
    delete from public.match_inputs where match_id = p_match;
    for r in select * from jsonb_array_elements(coalesce(p_finish -> 'ratings', '[]'::jsonb)) loop
      update public.ratings set
        rating = (r -> 'after' ->> 'rating')::double precision, rd = (r -> 'after' ->> 'rd')::double precision,
        vol = (r -> 'after' ->> 'vol')::double precision, games = (r -> 'after' ->> 'games')::int,
        wins = (r -> 'after' ->> 'wins')::int, losses = (r -> 'after' ->> 'losses')::int, draws = (r -> 'after' ->> 'draws')::int,
        last_played_at = now()
      where user_id = (r ->> 'user_id')::uuid and season = m.season and mode = m.mode;
    end loop;
  end if;
  return true;
end $$;

-- ============================================================ file d'attente (partie rapide et classée)

create table public.queue (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('quick', 'ranked')),
  hero text not null,
  deck text[] not null,
  rating double precision not null,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table public.queue enable row level security;

-- Écart de cote accepté : il s'élargit avec l'attente ; après 30 s, n'importe quel adversaire.
create function public._mm_window(waited double precision) returns double precision
language sql immutable set search_path = '' as $$
  select case when waited >= 30 then 1e9 else 150 + 25 * waited end;
$$;

create function public._mm_try(me uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; o record; w double precision; mid uuid;
begin
  select * into q from public.queue where user_id = me;
  if not found then return jsonb_build_object('status', 'idle'); end if;
  -- Joueurs partis sans prévenir (onglet fermé) : retirés de la file.
  delete from public.queue where last_seen < now() - interval '12 seconds' and user_id <> me;
  w := extract(epoch from now() - q.joined_at);
  select * into o from public.queue x
  where x.mode = q.mode and x.user_id <> me
    and abs(x.rating - q.rating) <= greatest(public._mm_window(w), public._mm_window(extract(epoch from now() - x.joined_at)))
  order by abs(x.rating - q.rating), x.joined_at
  limit 1 for update skip locked;
  if not found then return jsonb_build_object('status', 'waiting', 'waited', w); end if;
  mid := public._create_match(q.mode, me, q.hero, q.deck, o.user_id, o.hero, o.deck);
  return jsonb_build_object('status', 'match', 'match_id', mid);
end $$;

create function public._check_hero_deck(p_hero text, p_deck text[]) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_hero is null or p_hero not in ('colosse', 'assassin', 'druide') then raise exception 'bad_hero' using errcode = 'P0001'; end if;
  -- Le moteur vérifie le contenu et remplace un deck invalide par celui du héros.
  if p_deck is null or cardinality(p_deck) > 12 then raise exception 'bad_deck' using errcode = 'P0001'; end if;
end $$;

create function public.queue_join(p_mode text, p_hero text, p_deck text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mid uuid; s int := public.current_season(); r double precision;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile' using errcode = 'P0001'; end if;
  if p_mode not in ('quick', 'ranked') then raise exception 'bad_mode' using errcode = 'P0001'; end if;
  perform public._check_hero_deck(p_hero, p_deck);
  select match_id into mid from public.active_players where user_id = me;
  if mid is not null then return jsonb_build_object('status', 'match', 'match_id', mid); end if;
  perform pg_advisory_xact_lock(hashtext('rps-mm:' || p_mode));
  perform public._ensure_rating(me, s, p_mode);
  select rating into r from public.ratings where user_id = me and season = s and mode = p_mode;
  insert into public.queue (user_id, mode, hero, deck, rating) values (me, p_mode, p_hero, p_deck, r)
  on conflict (user_id) do update set hero = excluded.hero, deck = excluded.deck, rating = excluded.rating,
    joined_at = case when public.queue.mode = excluded.mode then public.queue.joined_at else now() end,
    mode = excluded.mode, last_seen = now();
  return public._mm_try(me);
end $$;

create function public.queue_poll() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mid uuid; md text;
begin
  select match_id into mid from public.active_players where user_id = me;
  if mid is not null then return jsonb_build_object('status', 'match', 'match_id', mid); end if;
  select mode into md from public.queue where user_id = me;
  if md is null then return jsonb_build_object('status', 'idle'); end if;
  perform pg_advisory_xact_lock(hashtext('rps-mm:' || md));
  update public.queue set last_seen = now() where user_id = me;
  return public._mm_try(me);
end $$;

create function public.queue_leave() returns void
language sql security definer set search_path = '' as $$
  delete from public.queue where user_id = (select auth.uid());
$$;

-- ============================================================ profils : création et mise à jour

create function public.create_profile(p_username text) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); p public.profiles; name text := btrim(p_username);
begin
  if me is null then raise exception 'not_authenticated' using errcode = 'P0001'; end if;
  if name is null or name !~ '^[A-Za-z0-9_À-ÖØ-öø-ÿ-]{3,16}$' then raise exception 'bad_username' using errcode = 'P0001'; end if;
  select * into p from public.profiles where id = me;
  if found then return p; end if;
  if exists (select 1 from public.profiles where lower(username) = lower(name)) then
    raise exception 'username_taken' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, username) values (me, name) returning * into p;
  return p;
exception when unique_violation then
  raise exception 'username_taken' using errcode = 'P0001';
end $$;

create function public.update_profile(p_hero text, p_skin text, p_frame text, p_title text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set
    avatar_hero = case when p_hero in ('colosse', 'assassin', 'druide') then p_hero else avatar_hero end,
    avatar_skin = nullif(left(coalesce(p_skin, ''), 24), ''),
    frame = nullif(left(coalesce(p_frame, ''), 24), ''),
    title = nullif(left(coalesce(p_title, ''), 24), '')
  where id = (select auth.uid());
end $$;

-- ============================================================ amis

create table public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index friendships_pair_key on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee_idx on public.friendships (addressee);
alter table public.friendships enable row level security;
create policy "chacun voit ses amitiés" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));

create function public._are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships
    where status = 'accepted' and least(requester, addressee) = least(a, b) and greatest(requester, addressee) = greatest(a, b));
$$;

-- Demande d'ami par pseudo. Si l'autre m'avait déjà demandé, on devient amis directement.
create function public.friend_request(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); target uuid; f record;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then raise exception 'no_profile' using errcode = 'P0001'; end if;
  select id into target from public.profiles where lower(username) = lower(btrim(p_username));
  if target is null then raise exception 'user_not_found' using errcode = 'P0001'; end if;
  if target = me then raise exception 'self' using errcode = 'P0001'; end if;
  select * into f from public.friendships
    where least(requester, addressee) = least(me, target) and greatest(requester, addressee) = greatest(me, target) for update;
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    if f.requester = me then return 'pending'; end if;
    update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
    return 'accepted';
  end if;
  if (select count(*) from public.friendships where requester = me and status = 'pending') >= 50 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into public.friendships (requester, addressee) values (me, target);
  return 'sent';
end $$;

create function public.friend_respond(p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now()
    where requester = p_user and addressee = me and status = 'pending';
  else
    delete from public.friendships where requester = p_user and addressee = me and status = 'pending';
  end if;
end $$;

-- Retire un ami, ou annule une demande envoyée.
create function public.friend_remove(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
  where least(requester, addressee) = least((select auth.uid()), p_user)
    and greatest(requester, addressee) = greatest((select auth.uid()), p_user);
$$;

-- Liste d'amis et demandes, avec le bilan face à face (toutes parties terminées entre nous).
create function public.friends_list()
returns table (user_id uuid, username text, avatar_hero text, avatar_skin text, frame text, title text,
               relation text, wins int, losses int, draws int, rating double precision, ranked_games int)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id),
  rel as (
    select case when f.requester = me.id then f.addressee else f.requester end as other,
           case when f.status = 'accepted' then 'friend' when f.requester = me.id then 'outgoing' else 'incoming' end as relation
    from public.friendships f, me where me.id in (f.requester, f.addressee)
  )
  select p.id, p.username, p.avatar_hero, p.avatar_skin, p.frame, p.title, rel.relation,
    coalesce(h.wins, 0)::int, coalesce(h.losses, 0)::int, coalesce(h.draws, 0)::int,
    r.rating, coalesce(r.games, 0)::int
  from rel
  join public.profiles p on p.id = rel.other
  cross join me
  left join lateral (
    select count(*) filter (where (m.outcome = 'p0' and m.p0 = me.id) or (m.outcome = 'p1' and m.p1 = me.id)) as wins,
           count(*) filter (where (m.outcome = 'p0' and m.p1 = me.id) or (m.outcome = 'p1' and m.p0 = me.id)) as losses,
           count(*) filter (where m.outcome = 'draw') as draws
    from public.matches m
    where m.status = 'finished' and ((m.p0 = me.id and m.p1 = p.id) or (m.p0 = p.id and m.p1 = me.id))
  ) h on true
  left join public.ratings r on r.user_id = p.id and r.season = public.current_season() and r.mode = 'ranked'
  order by rel.relation, lower(p.username);
$$;

-- ============================================================ défis entre amis

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  match_id uuid references public.matches (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 seconds'
);
create index challenges_to_idx on public.challenges (to_user, status);
create index challenges_from_idx on public.challenges (from_user, status);
alter table public.challenges enable row level security;
create policy "chacun voit ses défis" on public.challenges for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

-- Héros et deck de celui qui défie : secrets jusqu'à la partie.
create table public.challenge_decks (
  challenge_id uuid primary key references public.challenges (id) on delete cascade,
  hero text not null,
  deck text[] not null
);
alter table public.challenge_decks enable row level security;

create function public.challenge_send(p_to uuid, p_hero text, p_deck text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); cid uuid;
begin
  perform public._check_hero_deck(p_hero, p_deck);
  if me is null or not public._are_friends(me, p_to) then raise exception 'not_friends' using errcode = 'P0001'; end if;
  if exists (select 1 from public.active_players where user_id = me) then raise exception 'busy' using errcode = 'P0001'; end if;
  if exists (select 1 from public.active_players where user_id = p_to) then raise exception 'friend_busy' using errcode = 'P0001'; end if;
  update public.challenges set status = 'cancelled' where from_user = me and status = 'pending';
  insert into public.challenges (from_user, to_user) values (me, p_to) returning id into cid;
  insert into public.challenge_decks (challenge_id, hero, deck) values (cid, p_hero, p_deck);
  return cid;
end $$;

create function public.challenge_respond(p_id uuid, p_accept boolean, p_hero text default null, p_deck text[] default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c record; d record; mid uuid;
begin
  select * into c from public.challenges where id = p_id and to_user = me for update;
  if not found or c.status <> 'pending' then raise exception 'gone' using errcode = 'P0001'; end if;
  if c.expires_at < now() then
    update public.challenges set status = 'expired' where id = p_id;
    return jsonb_build_object('status', 'expired');
  end if;
  if not p_accept then
    update public.challenges set status = 'declined' where id = p_id;
    delete from public.challenge_decks where challenge_id = p_id;
    return jsonb_build_object('status', 'declined');
  end if;
  perform public._check_hero_deck(p_hero, p_deck);
  select * into d from public.challenge_decks where challenge_id = p_id;
  mid := public._create_match('friendly', c.from_user, d.hero, d.deck, me, p_hero, p_deck);
  update public.challenges set status = 'accepted', match_id = mid where id = p_id;
  delete from public.challenge_decks where challenge_id = p_id;
  return jsonb_build_object('status', 'accepted', 'match_id', mid);
end $$;

create function public.challenge_cancel(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.challenges set status = 'cancelled' where id = p_id and from_user = (select auth.uid()) and status = 'pending';
$$;

-- ============================================================ classement

create function public.leaderboard(p_limit int default 100)
returns table (place bigint, user_id uuid, username text, avatar_hero text, avatar_skin text, frame text,
               rating double precision, games int, wins int, losses int, draws int)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by r.rating desc, r.games desc, r.user_id), p.id, p.username, p.avatar_hero, p.avatar_skin, p.frame,
         r.rating, r.games, r.wins, r.losses, r.draws
  from public.ratings r join public.profiles p on p.id = r.user_id
  where r.season = public.current_season() and r.mode = 'ranked' and r.games >= 5 -- RANKED.placements
  order by r.rating desc, r.games desc, r.user_id
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

-- Ma cote classée de la saison, ma place (si mes placements sont faits) et ma partie en cours éventuelle.
create function public.my_ranked() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id),
  r as (select * from public.ratings, me where user_id = me.id and season = public.current_season() and mode = 'ranked')
  select jsonb_build_object(
    'season', public.current_season(),
    'rating', coalesce((select rating from r), 1200),
    'rd', coalesce((select rd from r), 350),
    'games', coalesce((select games from r), 0),
    'wins', coalesce((select wins from r), 0),
    'losses', coalesce((select losses from r), 0),
    'draws', coalesce((select draws from r), 0),
    'place', (select case when r.games >= 5 then 1 + (select count(*) from public.ratings x
               where x.season = r.season and x.mode = 'ranked' and x.games >= 5
                 and (x.rating > r.rating or (x.rating = r.rating and x.games > r.games))) end from r),
    'active_match', (select match_id from public.active_players, me where user_id = me.id));
$$;

-- ============================================================ droits

-- Supabase donne par défaut l'exécution des fonctions à tout le monde : on ferme, puis on ouvre au cas par cas.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.current_season(), public.leaderboard(int) to anon, authenticated;
grant execute on function
  public.create_profile(text), public.update_profile(text, text, text, text),
  public.queue_join(text, text, text[]), public.queue_poll(), public.queue_leave(),
  public.submit_mulligan(uuid, int[]), public.submit_choice(uuid, int, jsonb), public.forfeit_match(uuid),
  public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid), public.friends_list(),
  public.challenge_send(uuid, text, text[]), public.challenge_respond(uuid, boolean, text, text[]), public.challenge_cancel(uuid),
  public.my_ranked()
to authenticated;
grant execute on function public.match_save(uuid, int, jsonb, text, int, timestamptz, jsonb, jsonb) to service_role;

-- Tables : lecture seule via RLS pour les joueurs, aucune écriture directe.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke all on public.match_states, public.match_inputs, public.match_rounds, public.active_players,
  public.queue, public.challenge_decks from anon, authenticated;

-- Temps réel : défis et demandes d'amis arrivent instantanément (filtrés par RLS).
alter publication supabase_realtime add table public.challenges, public.friendships;
