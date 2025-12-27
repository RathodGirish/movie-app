# Quick Fix: PGRST205 Error

If you're seeing this error:
```
{
    "code": "PGRST205",
    "message": "Could not find the table 'public.clients' in the schema cache"
}
```

This means the database tables haven't been created yet. Here's how to fix it:

## Solution

1. **Go to your Supabase Dashboard**
   - Visit: https://supabase.com/dashboard
   - Select your project

2. **Open SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New query"

3. **Run the Schema**
   - Copy the contents of `supabase-schema.sql` file
   - Paste it into the SQL Editor
   - Click "Run" (or press Ctrl+Enter)

4. **Verify Tables Created**
   - Go to "Table Editor" in the left sidebar
   - You should see these tables:
     - `clients`
     - `bank_details`
     - `bills`
     - `company_info`
     - `bill_counter`

5. **Refresh Your App**
   - The app should automatically detect the tables
   - If you're still on the setup page, click "Recheck Database"

## Alternative: Use the Setup Page

The app should automatically show a setup page when tables are missing. If you see the setup page:

1. Click "Copy SQL Schema" to copy the SQL
2. Click "Open Supabase SQL Editor" to open your dashboard
3. Paste and run the SQL
4. Click "Recheck Database" on the setup page

## Still Having Issues?

- Make sure your `.env` file has the correct Supabase URL and keys
- Check that your Supabase project is active (not paused)
- Verify you have the correct project selected in Supabase dashboard
- Try refreshing the Supabase schema cache by running: `SELECT pg_notify('pgrst', 'reload schema');` in SQL Editor

