-- Tests des règles côté base de données (lancés par scripts/test-db.sh sur un Postgres jetable).
-- Chaque bloc échoue (et arrête tout) au premier assert faux.

-- Trois joueurs : Alice, Bruno, Chloé.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false), set_config('role', 'authenticated', false);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', false), set_config('request.jwt.claim.sub', '', false);
$$;
create function pg_temp.fails(q text, expected text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when others then
  if position(expected in sqlerrm) = 0 then raise notice 'erreur inattendue: %', sqlerrm; return false; end if;
  return true;
end $$;

create temp table t_ids (k text primary key, v uuid);
grant all on t_ids to public;

-- ---------------------------------------------------------------- profils
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.create_profile('Alice');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert pg_temp.fails($q$ select public.create_profile('alice') $q$, 'username_taken'), 'pseudo déjà pris (casse ignorée)';
  assert pg_temp.fails($q$ select public.create_profile('a b') $q$, 'bad_username'), 'pseudo invalide';
  assert pg_temp.fails($q$ select public.create_profile('xx') $q$, 'bad_username'), 'pseudo trop court';
end $$;
select public.create_profile('Bruno');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.create_profile('Chloé');
do $$ begin
  assert (select username from public.create_profile('autre')) = 'Chloé', 'un seul profil par compte';
  assert pg_temp.fails($q$ insert into public.profiles (id, username) values (gen_random_uuid(), 'pirate') $q$, 'permission denied'),
    'pas d''écriture directe';
  assert pg_temp.fails($q$ select * from public.match_states $q$, 'permission denied'), 'état des parties secret';
  assert pg_temp.fails($q$ select * from public.queue $q$, 'permission denied'), 'file d''attente secrète';
  assert pg_temp.fails($q$ select public.match_save(gen_random_uuid(), 0, '{}', 'over', 1, null, null, null) $q$, 'permission denied'),
    'seule la fonction serveur enregistre une partie';
end $$;
select public.update_profile('druide', 'sk', '', 'novice');
do $$ begin
  assert (select avatar_hero from public.profiles where username = 'Chloé') = 'druide';
  assert (select frame from public.profiles where username = 'Chloé') is null;
end $$;

-- ---------------------------------------------------------------- amis
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert public.friend_request('BRUNO') = 'sent';
  assert public.friend_request('bruno') = 'pending';
  assert pg_temp.fails($q$ select public.friend_request('alice') $q$, 'self');
  assert pg_temp.fails($q$ select public.friend_request('personne') $q$, 'user_not_found');
  assert (select relation from public.friends_list() where username = 'Bruno') = 'outgoing';
  -- Défier quelqu'un qui n'est pas (encore) ami : refusé.
  assert pg_temp.fails($q$ select public.challenge_send('00000000-0000-0000-0000-00000000000b', 'colosse', '{}') $q$, 'not_friends');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select count(*) from public.friendships) = 0, 'Chloé ne voit pas les amitiés des autres';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select relation from public.friends_list() where username = 'Alice') = 'incoming';
end $$;
select public.friend_respond('00000000-0000-0000-0000-00000000000a', true);
do $$ begin
  assert (select relation from public.friends_list() where username = 'Alice') = 'friend';
  assert public.friend_request('Alice') = 'already';
end $$;
-- Demande croisée : Chloé demande Alice, Alice demande Chloé → amis directement.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.friend_request('Alice');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert public.friend_request('chloé') = 'accepted';
end $$;
select public.friend_remove('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select count(*) from public.friends_list()) = 1;
end $$;

-- ---------------------------------------------------------------- défis
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into t_ids select 'c1', public.challenge_send('00000000-0000-0000-0000-00000000000b', 'colosse', array['golem']);
do $$ begin
  assert pg_temp.fails($q$ select * from public.challenge_decks $q$, 'permission denied'), 'deck du défi secret';
end $$;
-- Un nouveau défi annule le précédent.
insert into t_ids select 'c2', public.challenge_send('00000000-0000-0000-0000-00000000000b', 'assassin', '{}');
do $$ begin
  assert (select status from public.challenges where id = (select v from t_ids where k = 'c1')) = 'cancelled';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert pg_temp.fails($q$ select public.challenge_respond((select v from t_ids where k = 'c2'), true, 'druide', '{}') $q$, 'gone'),
    'seul le destinataire répond';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare r jsonb; m record; begin
  r := public.challenge_respond((select v from t_ids where k = 'c2'), true, 'druide', '{}');
  assert r ->> 'status' = 'accepted';
  select * into m from public.matches where id = (r ->> 'match_id')::uuid;
  assert m.mode = 'friendly' and m.status = 'active' and m.phase = 'mulligan';
  assert (m.hero0 = 'assassin' and m.hero1 = 'druide') or (m.hero0 = 'druide' and m.hero1 = 'assassin');
  assert m.mull_end - m.started_at = interval '18500 milliseconds';
  insert into t_ids values ('m1', m.id);
  assert (public.my_ranked() ->> 'active_match')::uuid = m.id;
  -- Pendant une partie, impossible d'entrer en file : on récupère la partie en cours.
  assert public.queue_join('ranked', 'druide', '{}') ->> 'match_id' = m.id::text;
end $$;

-- ---------------------------------------------------------------- envois pendant la partie
do $$ declare mid uuid := (select v from t_ids where k = 'm1'); begin
  perform public.submit_mulligan(mid, array[0, 2]);
  perform public.submit_mulligan(mid, array[1]); -- on peut changer d'avis
  assert pg_temp.fails(format('select public.submit_mulligan(%L, array[0,1,2,3,4,5])', mid), 'bad_input');
  assert pg_temp.fails(format('select public.submit_choice(%L, 1, %L)', mid, '{"sym":"R"}'), 'bad_round'), 'pas de choix pendant le mulligan';
end $$;
-- Le 2e mulligan fixe le début de la 1re manche ; ensuite le mulligan est définitif.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.submit_mulligan((select v from t_ids where k = 'm1'), '{}');
select pg_temp.as_admin();
do $$ declare m record; begin
  select * into m from public.matches where id = (select v from t_ids where k = 'm1');
  assert m.mull_done_at is not null and m.r1_at is null;
  assert public._r1_at(m.id) = m.mull_done_at + interval '5600 milliseconds';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare mid uuid := (select v from t_ids where k = 'm1'); begin
  assert pg_temp.fails(format('select public.submit_mulligan(%L, array[0])', mid), 'too_late'), 'mulligan définitif';
  assert pg_temp.fails(format('select public.submit_choice(%L, 1, %L)', mid, '{"sym":"R"}'), 'too_late'), 'manche 1 pas encore ouverte';
  assert pg_temp.fails(format('select public._r1_at(%L)', mid), 'permission denied'), 'fonction interne';
end $$;
-- Sans le 2e mulligan : la manche 1 s'ouvre au chrono, même si la fonction serveur n'est pas encore passée.
select pg_temp.as_admin();
update public.matches set mull_done_at = null, mull_end = now() - interval '4 seconds' where id = (select v from t_ids where k = 'm1');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.submit_choice((select v from t_ids where k = 'm1'), 1, '{"sym":"R"}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert pg_temp.fails(format('select public.submit_mulligan(%L, array[0])', (select v from t_ids where k = 'm1')), 'not_in_match');
  assert pg_temp.fails(format('select public.forfeit_match(%L)', (select v from t_ids where k = 'm1')), 'not_in_match');
  assert (select count(*) from public.matches) = 0, 'Chloé ne voit pas la partie des autres';
end $$;
-- La fonction serveur passe aux manches (r1_at dans le passé proche).
select pg_temp.as_admin();
update public.matches set phase = 'rounds', r1_at = now() - interval '1 second' where id = (select v from t_ids where k = 'm1');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare mid uuid := (select v from t_ids where k = 'm1'); begin
  perform public.submit_choice(mid, 1, '{"sym":"P","target":{"type":"hero"}}');
  perform public.submit_choice(mid, 1, '{"sym":"S","target":{"type":"hero"}}');
  assert pg_temp.fails(format('select public.submit_choice(%L, 3, %L)', mid, '{"sym":"R"}'), 'too_late'), 'trop tôt pour la manche 3';
  assert pg_temp.fails(format('select public.submit_choice(%L, 1, %L)', mid, '[1]'), 'bad_input');
  assert pg_temp.fails(format('select public.submit_choice(%L, 1, %L)', mid, jsonb_build_object('x', repeat('a', 500))), 'bad_input');
end $$;
select pg_temp.as_admin();
do $$ begin
  assert (select payload ->> 'sym' from public.match_inputs where match_id = (select v from t_ids where k = 'm1') and round = 1) = 'S';
  assert (select count(*) from public.match_inputs where match_id = (select v from t_ids where k = 'm1') and round = 0) = 2;
end $$;
update public.matches set r1_at = now() - interval '20 seconds' where id = (select v from t_ids where k = 'm1');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert pg_temp.fails(format('select public.submit_choice(%L, 1, %L)', (select v from t_ids where k = 'm1'), '{"sym":"R"}'), 'too_late'),
    'chrono écoulé';
end $$;
select public.forfeit_match((select v from t_ids where k = 'm1'));
select pg_temp.as_admin();
do $$ begin
  assert (select forfeit_side from public.matches where id = (select v from t_ids where k = 'm1')) is not null;
end $$;

-- ---------------------------------------------------------------- enregistrement de fin de partie (fonction serveur)
set role service_role;
do $$ declare mid uuid := (select v from t_ids where k = 'm1'); begin
  assert public.match_save(mid, 0, '{"x":1}', 'rounds', 2, now(), '[{"round":1,"log":{"a":1}}]', null);
  assert not public.match_save(mid, 0, '{"x":2}', 'rounds', 3, now(), null, null), 'version périmée refusée';
  assert public.match_save(mid, 1, '{"x":3}', 'over', 2, now(), null, '{"outcome":"p1","reason":"forfeit","ratings":[]}');
end $$;
select pg_temp.as_admin();
do $$ declare m record; begin
  select * into m from public.matches where id = (select v from t_ids where k = 'm1');
  assert m.status = 'finished' and m.outcome = 'p1' and m.reason = 'forfeit' and m.finished_at is not null;
  assert (select count(*) from public.active_players) = 0, 'les joueurs sont libérés';
  assert (select count(*) from public.match_rounds where match_id = m.id) = 1;
  assert (select count(*) from public.match_inputs where match_id = m.id) = 0, 'envois effacés à la fin';
end $$;
-- Bilan entre amis : Bruno a gagné (p1 = côté 1 ; on vérifie selon le tirage des côtés).
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare f record; bruno_side text; begin
  select case when p0 = '00000000-0000-0000-0000-00000000000b' then 'p0' else 'p1' end into bruno_side
  from public.matches where id = (select v from t_ids where k = 'm1');
  select * into f from public.friends_list() where username = 'Bruno';
  if bruno_side = 'p1' then assert f.losses = 1 and f.wins = 0, 'Alice a perdu contre Bruno';
  else assert f.wins = 1 and f.losses = 0, 'Alice a gagné contre Bruno'; end if;
end $$;

-- ---------------------------------------------------------------- file d'attente
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert public.queue_join('ranked', 'druide', '{}') ->> 'status' = 'waiting';
  assert pg_temp.fails($q$ select public.queue_join('ranked', 'ninja', '{}') $q$, 'bad_hero');
  assert pg_temp.fails($q$ select public.queue_join('friendly', 'druide', '{}') $q$, 'bad_mode');
  assert public.queue_poll() ->> 'status' = 'waiting';
end $$;
-- Bruno est bien plus fort : pas d'adversaire tout de suite…
select pg_temp.as_admin();
insert into public.ratings (user_id, season, mode, rating) values ('00000000-0000-0000-0000-00000000000b', 1, 'ranked', 1900);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert public.queue_join('ranked', 'colosse', '{}') ->> 'status' = 'waiting', 'écart de cote trop grand au début';
end $$;
-- … mais après 30 s d'attente, n'importe qui.
select pg_temp.as_admin();
update public.queue set joined_at = now() - interval '31 seconds' where user_id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare r jsonb; m record; begin
  r := public.queue_poll();
  assert r ->> 'status' = 'match', 'appariés après l''attente';
  select * into m from public.matches where id = (r ->> 'match_id')::uuid;
  assert m.mode = 'ranked';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert public.queue_poll() ->> 'status' = 'match', 'Chloé retrouve la partie';
  assert (public.my_ranked() ->> 'games')::int = 0;
  assert (public.my_ranked() ->> 'rating')::float = 1200;
  assert (public.my_ranked() ->> 'place') is null, 'pas de place avant les placements';
end $$;
select pg_temp.as_admin();
do $$ begin
  assert (select count(*) from public.queue) = 0;
  assert (select count(*) from public.ratings where season = 1 and mode = 'ranked') = 2;
end $$;

-- Joueur parti sans prévenir : retiré de la file.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.queue_join('quick', 'colosse', '{}');
select pg_temp.as_admin();
update public.queue set last_seen = now() - interval '20 seconds', joined_at = now() - interval '60 seconds';
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000d');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select public.create_profile('Dan');
do $$ begin
  assert public.queue_join('quick', 'druide', '{}') ->> 'status' = 'waiting', 'pas apparié avec un joueur parti';
end $$;
select public.queue_leave();
select pg_temp.as_admin();
do $$ begin
  assert (select count(*) from public.queue) = 0;
end $$;

-- ---------------------------------------------------------------- présence (en ligne / en partie)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.heartbeat();
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert (select online from public.friends_list() where username = 'Bruno'), 'Bruno vient de donner signe de vie';
  assert pg_temp.fails('select * from public.presence', 'permission denied'), 'table illisible directement';
end $$;
-- En partie : d'après active_players.
select pg_temp.as_admin();
create temp table t_active as select * from public.active_players where user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.active_players where user_id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin assert not (select in_game from public.friends_list() where username = 'Bruno'); end $$;
select pg_temp.as_admin();
insert into public.active_players select user_id, (select id from public.matches limit 1) from (values ('00000000-0000-0000-0000-00000000000b'::uuid)) v(user_id);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin assert (select in_game from public.friends_list() where username = 'Bruno'); end $$;
select pg_temp.as_admin();
delete from public.active_players where user_id = '00000000-0000-0000-0000-00000000000b';
insert into public.active_players select * from t_active;
update public.presence set seen_at = now() - interval '2 minutes';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert not (select online from public.friends_list() where username = 'Bruno'), 'plus de signe de vie : hors ligne';
end $$;
set role anon;
do $$ begin
  assert pg_temp.fails('select public.heartbeat()', 'permission denied');
end $$;
select pg_temp.as_admin();

-- ---------------------------------------------------------------- classement
insert into public.ratings (user_id, season, mode, rating, games) values
  ('00000000-0000-0000-0000-00000000000a', 1, 'ranked', 1500, 7),
  ('00000000-0000-0000-0000-00000000000d', 1, 'ranked', 1300, 4)
on conflict (user_id, season, mode) do update set rating = excluded.rating, games = excluded.games;
update public.ratings set games = 12 where user_id = '00000000-0000-0000-0000-00000000000b';
set role anon;
do $$ begin
  assert (select count(*) from public.leaderboard(10)) = 2, 'seuls les joueurs placés apparaissent';
  assert (select username from public.leaderboard(10) where place = 1) = 'Bruno';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert (public.my_ranked() ->> 'place')::int = 2;
end $$;

-- Nouvelle saison : la cote se resserre vers 1200.
select pg_temp.as_admin();
insert into public.seasons values (2, 'Saison 2', now() - interval '1 second');
select public._ensure_rating('00000000-0000-0000-0000-00000000000b', 2, 'ranked');
do $$ begin
  assert public.current_season() = 2;
  assert (select rating from public.ratings where user_id = '00000000-0000-0000-0000-00000000000b' and season = 2) = 1550;
end $$;

select 'ok' as tests_base_de_donnees;
