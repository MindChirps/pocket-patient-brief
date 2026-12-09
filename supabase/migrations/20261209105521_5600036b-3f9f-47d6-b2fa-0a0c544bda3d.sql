REVOKE ALL ON TABLE public.feedback FROM anon, authenticated;
GRANT INSERT ON TABLE public.feedback TO anon;
GRANT ALL ON TABLE public.feedback TO service_role;
REVOKE ALL ON TABLE public.ai_rate_limits FROM anon, authenticated;
GRANT ALL ON TABLE public.ai_rate_limits TO service_role;
REVOKE ALL ON FUNCTION public.consume_ai_request(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_request(text, date) TO service_role;