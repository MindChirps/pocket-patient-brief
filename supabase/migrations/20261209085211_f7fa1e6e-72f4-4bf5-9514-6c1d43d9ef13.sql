CREATE TABLE public.feedback (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz DEFAULT now(),
 used_in_visit boolean,
 covered_something_new boolean,
 visit_type text,
 comment text,
 app_version text
);
GRANT INSERT ON public.feedback TO anon;
GRANT ALL ON public.feedback TO service_role;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY feedback_anon_insert ON public.feedback FOR INSERT TO anon WITH CHECK (true);
CREATE FUNCTION public.validate_feedback() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF char_length(NEW.visit_type) > 40 OR char_length(NEW.comment) > 500 OR char_length(NEW.app_version) > 20 THEN
  RAISE EXCEPTION 'Feedback exceeds permitted length';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER feedback_validate BEFORE INSERT OR UPDATE ON public.feedback FOR EACH ROW EXECUTE FUNCTION public.validate_feedback();

CREATE TABLE public.ai_rate_limits (
 ip_hash text NOT NULL,
 day date NOT NULL,
 count int NOT NULL,
 PRIMARY KEY (ip_hash, day)
);
GRANT ALL ON public.ai_rate_limits TO service_role;
ALTER TABLE public.ai_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.consume_ai_request(p_ip_hash text, p_day date) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE accepted_count int;
BEGIN
 INSERT INTO public.ai_rate_limits AS limits (ip_hash, day, count) VALUES (p_ip_hash, p_day, 1)
 ON CONFLICT (ip_hash, day) DO UPDATE SET count = limits.count + 1 WHERE limits.count < 20
 RETURNING count INTO accepted_count;
 RETURN accepted_count IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_ai_request(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_request(text, date) TO service_role;
REVOKE ALL ON FUNCTION public.validate_feedback() FROM PUBLIC, anon, authenticated;