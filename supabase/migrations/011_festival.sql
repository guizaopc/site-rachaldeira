-- 011: Festival da diretoria
-- Um festival tem capitães; cada capitão monta o seu time (nome, logo, cores, elenco).
-- Jogos, gols/assistências/cartões e campeão ficam registrados aqui.
--
-- Leitura é pública. Toda escrita passa pelas server actions do site, que validam
-- (admin/diretor ou capitão do time) e gravam com a service role. Por isso as
-- policies de escrita abaixo só liberam admin direto pelo cliente.

-- ---------------------------------------------------------------
-- Festivais
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festivals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
    edition TEXT CHECK (char_length(edition) <= 60),
    description TEXT CHECK (char_length(description) <= 5000),
    rules TEXT CHECK (char_length(rules) <= 10000),
    prize TEXT CHECK (char_length(prize) <= 500),
    location TEXT CHECK (char_length(location) <= 300),
    start_date TIMESTAMPTZ,
    end_date TIMESTAMPTZ,
    draft_deadline TIMESTAMPTZ,
    logo_url TEXT,
    banner_url TEXT,
    status TEXT NOT NULL DEFAULT 'montagem'
        CHECK (status IN ('rascunho', 'montagem', 'em_andamento', 'finalizado')),
    max_players_per_team INTEGER NOT NULL DEFAULT 10 CHECK (max_players_per_team BETWEEN 1 AND 40),
    champion_team_id UUID,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS festivals_start_idx ON public.festivals (start_date DESC);

-- ---------------------------------------------------------------
-- Times (um por capitão)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festival_teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    festival_id UUID NOT NULL REFERENCES public.festivals(id) ON DELETE CASCADE,
    captain_member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    short_name TEXT CHECK (char_length(short_name) <= 4),
    slogan TEXT CHECK (char_length(slogan) <= 140),
    logo_url TEXT,
    primary_color TEXT NOT NULL DEFAULT '#093a9f' CHECK (primary_color ~ '^#[0-9a-fA-F]{6}$'),
    secondary_color TEXT NOT NULL DEFAULT '#ffffff' CHECK (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (festival_id, captain_member_id)
);

CREATE INDEX IF NOT EXISTS festival_teams_festival_idx ON public.festival_teams (festival_id);

ALTER TABLE public.festivals
    DROP CONSTRAINT IF EXISTS festivals_champion_team_fk;
ALTER TABLE public.festivals
    ADD CONSTRAINT festivals_champion_team_fk
    FOREIGN KEY (champion_team_id) REFERENCES public.festival_teams(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------
-- Elenco (um integrante só pode estar em um time por festival)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festival_team_players (
    team_id UUID NOT NULL REFERENCES public.festival_teams(id) ON DELETE CASCADE,
    festival_id UUID NOT NULL REFERENCES public.festivals(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
    shirt_number INTEGER CHECK (shirt_number IS NULL OR shirt_number BETWEEN 0 AND 99),
    pick_order INTEGER,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (team_id, member_id),
    UNIQUE (festival_id, member_id)
);

CREATE INDEX IF NOT EXISTS festival_team_players_festival_idx ON public.festival_team_players (festival_id);

-- ---------------------------------------------------------------
-- Jogos
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festival_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    festival_id UUID NOT NULL REFERENCES public.festivals(id) ON DELETE CASCADE,
    team_a_id UUID NOT NULL REFERENCES public.festival_teams(id) ON DELETE CASCADE,
    team_b_id UUID NOT NULL REFERENCES public.festival_teams(id) ON DELETE CASCADE,
    stage TEXT NOT NULL DEFAULT 'grupos'
        CHECK (stage IN ('grupos', 'quartas', 'semi', 'terceiro', 'final', 'amistoso')),
    scheduled_at TIMESTAMPTZ,
    score_a INTEGER CHECK (score_a IS NULL OR score_a >= 0),
    score_b INTEGER CHECK (score_b IS NULL OR score_b >= 0),
    penalties_a INTEGER CHECK (penalties_a IS NULL OR penalties_a >= 0),
    penalties_b INTEGER CHECK (penalties_b IS NULL OR penalties_b >= 0),
    status TEXT NOT NULL DEFAULT 'agendado' CHECK (status IN ('agendado', 'ao_vivo', 'finalizado')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (team_a_id <> team_b_id)
);

CREATE INDEX IF NOT EXISTS festival_matches_festival_idx ON public.festival_matches (festival_id, scheduled_at);

-- ---------------------------------------------------------------
-- Lances (gols, assistências, cartões)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festival_match_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES public.festival_matches(id) ON DELETE CASCADE,
    festival_id UUID NOT NULL REFERENCES public.festivals(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES public.festival_teams(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('gol', 'assistencia', 'amarelo', 'vermelho')),
    minute INTEGER CHECK (minute IS NULL OR minute BETWEEN 0 AND 200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS festival_match_events_match_idx ON public.festival_match_events (match_id);
CREATE INDEX IF NOT EXISTS festival_match_events_festival_idx ON public.festival_match_events (festival_id, type);

-- ---------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS festivals_updated_at ON public.festivals;
CREATE TRIGGER festivals_updated_at BEFORE UPDATE ON public.festivals
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS festival_teams_updated_at ON public.festival_teams;
CREATE TRIGGER festival_teams_updated_at BEFORE UPDATE ON public.festival_teams
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS festival_matches_updated_at ON public.festival_matches;
CREATE TRIGGER festival_matches_updated_at BEFORE UPDATE ON public.festival_matches
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------
ALTER TABLE public.festivals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.festival_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.festival_team_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.festival_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.festival_match_events ENABLE ROW LEVEL SECURITY;

-- Leitura pública (rascunhos ficam escondidos de quem não é admin)
DROP POLICY IF EXISTS "Leitura pública de festivais" ON public.festivals;
CREATE POLICY "Leitura pública de festivais" ON public.festivals
    FOR SELECT USING (status <> 'rascunho' OR public.is_admin());

DROP POLICY IF EXISTS "Leitura pública de times do festival" ON public.festival_teams;
CREATE POLICY "Leitura pública de times do festival" ON public.festival_teams
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Leitura pública de elencos do festival" ON public.festival_team_players;
CREATE POLICY "Leitura pública de elencos do festival" ON public.festival_team_players
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Leitura pública de jogos do festival" ON public.festival_matches;
CREATE POLICY "Leitura pública de jogos do festival" ON public.festival_matches
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Leitura pública de lances do festival" ON public.festival_match_events;
CREATE POLICY "Leitura pública de lances do festival" ON public.festival_match_events
    FOR SELECT USING (true);

-- Escrita direta só para admin (o site grava via service role após validar)
DROP POLICY IF EXISTS "Admin gerencia festivais" ON public.festivals;
CREATE POLICY "Admin gerencia festivais" ON public.festivals
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin gerencia times do festival" ON public.festival_teams;
CREATE POLICY "Admin gerencia times do festival" ON public.festival_teams
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin gerencia elencos do festival" ON public.festival_team_players;
CREATE POLICY "Admin gerencia elencos do festival" ON public.festival_team_players
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin gerencia jogos do festival" ON public.festival_matches;
CREATE POLICY "Admin gerencia jogos do festival" ON public.festival_matches
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin gerencia lances do festival" ON public.festival_match_events;
CREATE POLICY "Admin gerencia lances do festival" ON public.festival_match_events
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON public.festivals, public.festival_teams, public.festival_team_players,
    public.festival_matches, public.festival_match_events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.festivals, public.festival_teams, public.festival_team_players,
    public.festival_matches, public.festival_match_events TO authenticated;
