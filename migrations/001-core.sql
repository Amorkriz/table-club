-- Members belong to a durable gathering. The lineup and display names at
-- the start of a match are copied independently from mutable room membership.
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 12),
  avatar smallint NOT NULL CHECK (avatar BETWEEN 0 AND 11),
  public_scores boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE user_identities (
  provider text NOT NULL,
  subject text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attributes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider,subject)
);
CREATE INDEX identities_by_user ON user_identities(user_id);
CREATE TABLE sessions (
  digest text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge text, purpose text, challenge_until timestamptz,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '180 days',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE games (
  id text PRIMARY KEY, slug text NOT NULL UNIQUE, counts smallint[] NOT NULL,
  join_at text NOT NULL CHECK(join_at IN ('hand','match')),
  CHECK (cardinality(counts)>0)
);
CREATE TABLE rooms (
  code text PRIMARY KEY, host_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL DEFAULT '', secret text, capacity smallint NOT NULL DEFAULT 20,
  game_id text REFERENCES games(id), seats smallint, settings jsonb NOT NULL DEFAULT '{}',
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz,
  CHECK ((game_id IS NULL AND seats IS NULL) OR (game_id IS NOT NULL AND seats BETWEEN 2 AND capacity))
);
CREATE INDEX open_rooms ON rooms(updated_at) WHERE closed_at IS NULL;
CREATE TABLE room_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id), bot_name text, seat smallint CHECK (seat>0),
  mode text NOT NULL CHECK(mode IN ('waiting','seated','watching','queued')),
  queued_at timestamptz, joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  UNIQUE(room_code,user_id), UNIQUE(room_code,seat),
  CHECK((mode='seated')=(seat IS NOT NULL)), CHECK ((mode='queued')=(queued_at IS NOT NULL)),
  CHECK((user_id IS NULL)=(bot_name IS NOT NULL)), CHECK(user_id IS NOT NULL OR mode='seated')
);
CREATE INDEX recent_rooms ON room_members(user_id,last_seen DESC);
CREATE TABLE matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_code text NOT NULL REFERENCES rooms(code),
  game_id text NOT NULL REFERENCES games(id), settings jsonb NOT NULL, engine_version text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
  status text NOT NULL CHECK(status IN ('playing','finished','aborted')),
  seq integer NOT NULL DEFAULT 0, state jsonb NOT NULL, next_at timestamptz,
  CHECK ((status='playing')=(ended_at IS NULL))
);
CREATE UNIQUE INDEX one_live_match ON matches(room_code) WHERE status='playing';
CREATE INDEX room_history ON matches(room_code,started_at DESC);
CREATE INDEX scheduled ON matches(next_at) WHERE next_at IS NOT NULL;
ALTER TABLE rooms ADD COLUMN match_id uuid REFERENCES matches(id);
CREATE TABLE match_players (
  match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  seat smallint NOT NULL, user_id uuid REFERENCES users(id), name text NOT NULL, avatar smallint NOT NULL,
  took_over boolean NOT NULL DEFAULT false, score integer, won boolean, place smallint,
  PRIMARY KEY(match_id,seat), UNIQUE(match_id,user_id)
);
CREATE INDEX personal_history ON match_players(user_id,match_id);
-- Server-only state. A replay is always projected again for its requesting player.
CREATE TABLE match_events (
  match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE, seq integer NOT NULL,
  actor smallint, action text NOT NULL, delta jsonb NOT NULL, at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(match_id,seq)
);
CREATE TABLE match_snapshots (
  match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE, seq integer NOT NULL,
  state jsonb NOT NULL, PRIMARY KEY(match_id,seq)
);
