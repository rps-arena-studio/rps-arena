-- Présence vue par la base : « en ligne » et « en partie » ne dépendent plus seulement du temps réel.
--
-- Le jeu appelle heartbeat() toutes les 30 s tant qu'il est ouvert. friends_list() indique alors
-- pour chaque ami s'il est en ligne (signe de vie depuis moins de 75 s) et s'il est en partie.
-- La table presence n'est lisible par personne directement : seule friends_list() s'en sert.

create table public.presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.presence enable row level security;
revoke all on public.presence from anon, authenticated;

create function public.heartbeat() returns void
language sql security definer set search_path = '' as $$
  insert into public.presence (user_id, seen_at)
  select p.id, now() from public.profiles p where p.id = (select auth.uid())
  on conflict (user_id) do update set seen_at = excluded.seen_at
    where public.presence.seen_at < now() - interval '10 seconds';
$$;

drop function public.friends_list();
create function public.friends_list()
returns table (user_id uuid, username text, avatar_hero text, avatar_skin text, frame text, title text,
               relation text, wins int, losses int, draws int, rating double precision, ranked_games int,
               online boolean, in_game boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id),
  rel as (
    select case when f.requester = me.id then f.addressee else f.requester end as other,
           case when f.status = 'accepted' then 'friend' when f.requester = me.id then 'outgoing' else 'incoming' end as relation
    from public.friendships f, me where me.id in (f.requester, f.addressee)
  )
  select p.id, p.username, p.avatar_hero, p.avatar_skin, p.frame, p.title, rel.relation,
    coalesce(h.wins, 0)::int, coalesce(h.losses, 0)::int, coalesce(h.draws, 0)::int,
    r.rating, coalesce(r.games, 0)::int,
    -- En ligne / en partie : seulement pour les amis confirmés.
    rel.relation = 'friend' and coalesce(pr.seen_at > now() - interval '75 seconds', false),
    rel.relation = 'friend' and exists (select 1 from public.active_players a where a.user_id = p.id)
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
  left join public.presence pr on pr.user_id = p.id
  order by rel.relation, lower(p.username);
$$;

revoke execute on function public.heartbeat(), public.friends_list() from public, anon, authenticated;
grant execute on function public.heartbeat(), public.friends_list() to authenticated;
