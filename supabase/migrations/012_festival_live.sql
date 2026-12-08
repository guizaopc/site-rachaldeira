-- 012: Transmissão ao vivo do Festival
-- Link do YouTube no festival (transmissão geral) e em cada jogo (sobrepõe o geral).
-- Liga o Realtime nas tabelas de jogos e lances para o placar atualizar sozinho no site.

ALTER TABLE public.festivals
    ADD COLUMN IF NOT EXISTS stream_url TEXT CHECK (char_length(stream_url) <= 500);

ALTER TABLE public.festival_matches
    ADD COLUMN IF NOT EXISTS stream_url TEXT CHECK (char_length(stream_url) <= 500);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'festival_matches') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.festival_matches;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'festival_match_events') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.festival_match_events;
    END IF;
END $$;
