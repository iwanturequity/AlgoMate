# AlgoMate - Collaborative Coding Platform

AlgoMate is a collaborative coding platform that allows users to practice coding problems together in real-time.

## Features

- Real-time collaborative code editing
- User authentication with Supabase
- Matchmaking system to pair users for practice
- Code execution using Piston API
- Chat functionality for communication

## Setup

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Supabase account

### Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Create a `.env.local` file with the following variables:

```
# Public Supabase Keys (used by frontend)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Private Key for Scripts (used only in server-side code like setup)
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Other app-level settings
PISTON_API_URL=https://emkc.org/api/v2/piston/execute
NEXT_PUBLIC_APP_NAME=AlgoMate
```

### Supabase Setup

1. Create a new Supabase project
2. Get your Supabase URL and keys from the project settings
3. Set up the database schema by running:

```bash
node scripts/create-profiles.js
```

Alternatively, you can manually set up the database by running the SQL in the Supabase SQL Editor:

```sql
-- Create profiles table for user information
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR,
  display_name VARCHAR,
  avatar_url VARCHAR,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add trigger to create profile when user signs up
CREATE OR REPLACE FUNCTION create_profile_for_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS create_profile_after_signup ON auth.users;
CREATE TRIGGER create_profile_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION create_profile_for_user();

-- Add profiles to realtime publication
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime FOR TABLE rooms, match_queue, messages, user_presence, profiles;
COMMIT;

-- RLS policy for profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view any profile"
  ON profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);
```

4. Seed the questions database:

```bash
node scripts/seed-questions.js
```

### Running the Application

1. Start the development server:

```bash
npm run dev
```

2. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Troubleshooting

### Profile Creation Issues

If users are not being added to the profiles table upon signup:

1. Check that the `create_profile_after_signup` trigger is properly set up
2. Verify that the RLS policies are correctly configured
3. Run the `create-profiles.js` script to ensure the database schema is correct 