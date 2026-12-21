DROP POLICY feedback_anon_insert ON public.feedback;
CREATE POLICY feedback_anon_insert ON public.feedback FOR INSERT TO anon WITH CHECK (
  used_in_visit IS NOT NULL
  AND covered_something_new IS NOT NULL
  AND visit_type = ANY (ARRAY['New diagnosis', 'Second opinion', 'Treatment change', 'Routine follow-up', 'Test results', 'New symptom / problem'])
  AND app_version = '1.0.0'
  AND comment IS NOT NULL
  AND char_length(comment) <= 500
);