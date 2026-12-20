CREATE TABLE room_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, room_code text NOT NULL REFERENCES rooms(code),
  name text NOT NULL, avatar smallint NOT NULL, user_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 180),
  sent_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX recent_messages ON room_messages(room_code,id DESC);
CREATE TABLE achievements (
  id text PRIMARY KEY, sort smallint UNIQUE NOT NULL
);
INSERT INTO achievements(id,sort) VALUES
('first',1),('victory',2),('tour',3),('company',4),('host',5),('streak',6),('veteran',7),('rivals',8),
('ninja',9),('incan',10),('tide',11),('rummy',12),('wonders',13),('splendor',14);
CREATE TABLE user_achievements (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES achievements(id), match_id uuid NOT NULL REFERENCES matches(id),
  won_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,achievement_id)
);
CREATE TABLE friendships (
  sender uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, recipient uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  accepted boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(sender<>recipient), PRIMARY KEY(sender,recipient)
);
CREATE UNIQUE INDEX friendship_pair ON friendships(least(sender,recipient), greatest(sender,recipient));
-- Leaderboards are computed from completed results, not client-reported scores.
-- Friend games, bot games and abandoned games are never combined in one win rate.
CREATE INDEX finished_matches ON matches(game_id,ended_at DESC) WHERE status='finished';
