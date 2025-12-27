# Supabase Setup Guide

This guide will help you set up your Supabase database and connect it to the Simple Bill Manager app.

## Prerequisites

- A Supabase account (sign up at https://supabase.com)
- Your Supabase project URL and API keys

## Step 1: Create Environment Variables

Create a `.env` file in the root directory of your project with the following content:

```env
VITE_SUPABASE_URL=your-project-url.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_sl3wePldqzaw93ApPLQXHQ_X51OBZnS
VITE_SUPABASE_SERVICE_ROLE_KEY=sb_secret_YgdcnUwgIzfL4qT6FZ1iqw_4cdS2P0e
```

**Important:** Replace `your-project-url.supabase.co` with your actual Supabase project URL. You can find this in your Supabase project settings under "API" → "Project URL".

## Step 2: Set Up Database Tables

You have two options for setting up the database:

### Option A: Automatic Setup (Recommended)

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `supabase-rpc-function.sql` into the SQL Editor
4. Click "Run" to create/refresh the RPC function
5. The app will now automatically create **all tables including items with unit** when you first run it

### Option B: Manual Setup

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `supabase-schema.sql` into the SQL Editor
4. Click "Run" to execute the SQL script (creates all tables including items with unit)

This will create the following tables:
- `clients` - Stores client information
- `bank_details` - Stores bank account details
- `bills` - Stores invoice/bill data
- `company_info` - Stores your company information
- `bill_counter` - Tracks bill numbering

**Note:** If tables are missing, the app will automatically show a setup page when you first run it. You can use the setup page to copy the SQL schema and run it manually.

## Step 3: Verify Row Level Security (RLS)

The schema includes Row Level Security policies that allow all operations. If you want to add authentication later, you can modify these policies in the Supabase dashboard under "Authentication" → "Policies".

## Step 5: Deploy Edge Function for Super Admin User Creation

To create users (Admin/User) from inside the app, deploy the Edge Function:

1. Install Supabase CLI and link your project
2. Deploy:

```bash
supabase functions deploy create-user
```

3. Set function secrets in Supabase Dashboard:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

After this, Super Admin can open **User Management** in the app and create users.

## Step 4: Test the Connection

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Navigate to the app and try creating a client or bill
3. Check your Supabase dashboard → "Table Editor" to verify data is being saved

## Troubleshooting

### Error: Missing Supabase environment variables
- Make sure your `.env` file is in the root directory
- Verify the variable names start with `VITE_`
- Restart your development server after creating/modifying `.env`

### Error: Failed to fetch / Network error
- Check that your Supabase URL is correct
- Verify your API keys are valid
- Check your Supabase project is active (not paused)

### Data not appearing
- Check the Supabase dashboard → "Table Editor" to see if data exists
- Verify RLS policies allow your operations
- Check browser console for specific error messages

## Notes

- The secret key (`VITE_SUPABASE_SERVICE_ROLE_KEY`) is included for reference but is typically only used server-side. The anon key is safe to use in client-side code.
- All data operations are now asynchronous, so the app will handle loading states automatically.
- The database uses UUIDs for all IDs, which are automatically generated.

