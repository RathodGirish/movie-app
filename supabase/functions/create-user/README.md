## create-user Edge Function

Creates a new Supabase Auth user and a matching row in `public.user_profiles`.

### Deploy

1. Install Supabase CLI
2. Login and link your project
3. Deploy:

```bash
supabase functions deploy create-user
```

### Required secrets (set in Supabase Dashboard → Project Settings → Functions → Secrets)

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

### Security

The function checks the caller’s JWT and verifies they are `super_admin` via `public.user_profiles`.
Only then it uses the service role key to create the user.


