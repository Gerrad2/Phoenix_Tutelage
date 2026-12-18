-- Allow the Phoenix backend to manage user roles.
-- RLS remains enabled.

CREATE POLICY user_roles_backend_insert
ON public.user_roles
FOR INSERT
TO phoenix_auth_backend
WITH CHECK (true);

CREATE POLICY user_roles_backend_select
ON public.user_roles
FOR SELECT
TO phoenix_auth_backend
USING (true);

CREATE POLICY user_roles_backend_update
ON public.user_roles
FOR UPDATE
TO phoenix_auth_backend
USING (true)
WITH CHECK (true);