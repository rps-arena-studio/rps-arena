-- Début de la 1re manche calculé par la base elle-même.
--
-- Avant : la 1re manche ne pouvait recevoir de choix qu'après le passage de la fonction serveur
-- `match` (qui enregistre r1_at). Si aucun joueur ne l'appelait à temps, les choix de la manche 1
-- étaient refusés. Maintenant la base calcule le même horaire que l'arbitre (src/server/match.ts) :
--   - les deux mulligans reçus à l'instant T : manche 1 à min(T, fin du mulligan) + 5,6 s ;
--   - sinon : fin du mulligan + 5,6 s, dès que le chrono du mulligan est écoulé.
-- Le mulligan devient définitif dès que les deux joueurs ont répondu.

alter table public.matches add column mull_done_at timestamptz;

-- Début de la 1re manche (null : pas encore connu).
create function public._r1_at(p_match uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select coalesce(
    m.r1_at,
    -- (least() ignore les null : d'où le case)
    case when m.mull_done_at is not null
      then least(m.mull_done_at, m.mull_end) + interval '5600 milliseconds' end, -- afterMulliganMs
    case when now() >= m.mull_end + interval '600 milliseconds' -- graceMs
      then m.mull_end + interval '5600 milliseconds' end)
  from public.matches m where m.id = p_match
$$;
revoke execute on function public._r1_at(uuid) from public, anon, authenticated;

create or replace function public.submit_mulligan(p_match uuid, p_replace int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_side smallint := public._side(p_match); m record;
begin
  if v_side is null then raise exception 'not_in_match' using errcode = 'P0001'; end if;
  -- Verrou : deux mulligans simultanés passent l'un après l'autre (mull_done_at fiable).
  select * into m from public.matches where id = p_match for update;
  if m.status <> 'active' or m.phase <> 'mulligan' or m.mull_done_at is not null
     or now() > m.mull_end + interval '600 milliseconds' then -- graceMs
    raise exception 'too_late' using errcode = 'P0001';
  end if;
  if p_replace is null or cardinality(p_replace) > 5 then raise exception 'bad_input' using errcode = 'P0001'; end if;
  insert into public.match_inputs (match_id, round, side, payload) values (p_match, 0, v_side, to_jsonb(p_replace))
  on conflict (match_id, round, side) do update set payload = excluded.payload, updated_at = now();
  if (select count(*) from public.match_inputs where match_id = p_match and round = 0) = 2 then
    update public.matches set mull_done_at = now() where id = p_match;
  end if;
end $$;

create or replace function public.submit_choice(p_match uuid, p_round int, p_choice jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_side smallint := public._side(p_match); m record; t1 timestamptz; t0 timestamptz;
begin
  if v_side is null then raise exception 'not_in_match' using errcode = 'P0001'; end if;
  select * into m from public.matches where id = p_match;
  t1 := public._r1_at(p_match);
  if m.status <> 'active' or m.phase = 'over' or t1 is null or p_round < m.round or p_round > 15 then
    raise exception 'bad_round' using errcode = 'P0001';
  end if;
  t0 := t1 + (p_round - 1) * interval '12000 milliseconds'; -- roundMs
  if now() < t0 - interval '2 seconds' or now() > t0 + interval '9600 milliseconds' then -- chooseMs 9000 + graceMs 600
    raise exception 'too_late' using errcode = 'P0001';
  end if;
  if p_choice is null or jsonb_typeof(p_choice) <> 'object' or octet_length(p_choice::text) > 400 then
    raise exception 'bad_input' using errcode = 'P0001';
  end if;
  insert into public.match_inputs (match_id, round, side, payload) values (p_match, p_round, v_side, p_choice)
  on conflict (match_id, round, side) do update set payload = excluded.payload, updated_at = now();
end $$;
