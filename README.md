# AlgoMate - Collaborative Coding Platform

AlgoMate is a collaborative coding platform that allows users to practice coding problems together in real-time.

## Features

- Real-time collaborative code editing
- User authentication with Supabase
- Matchmaking system to pair users for practice
- Code execution using Piston API
- Chat functionality for communication

## Video Call Feature

AlgoMate integrates video calling using Jitsi Meet, allowing users to collaborate face-to-face while coding together.

### Configuration

The video call feature can be configured in your `.env.local` file:

```
# Default Jitsi server
NEXT_PUBLIC_JITSI_URL=https://meet.jit.si

# For production, you may want to use your own Jitsi server:
# NEXT_PUBLIC_JITSI_URL=https://your-jitsi-server.com
```

### Features

- Browser compatibility detection
- Error handling with clear user feedback
- Fallback option to open in new tab
- Connection status indicators
- Help section with troubleshooting tips
- Automatic retry on connection failure

### Troubleshooting

If users experience issues with video calls:

1. Ensure they're using a modern browser (Chrome, Firefox, or Edge)
2. Check that camera and microphone permissions are granted
3. Verify that WebRTC is not blocked by network policies
4. Try the "Join in new tab" option as a fallback
5. For persistent issues, consider using a custom Jitsi server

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

### Production Deployment Considerations

When deploying the video call feature to production, consider the following:

1. **Jitsi Server:**
   - By default, the app uses the public Jitsi Meet server (https://meet.jit.si)
   - For production with high traffic, consider setting up your own Jitsi server
   - Update the `NEXT_PUBLIC_JITSI_URL` environment variable with your server URL

2. **HTTPS Requirements:**
   - Video calls require HTTPS to access camera and microphone
   - Ensure your production deployment uses HTTPS

3. **Browser Permissions:**
   - Users will need to grant camera and microphone permissions
   - The app includes helpful messages to guide users through permission requests

4. **Bandwidth Considerations:**
   - Video calls consume significant bandwidth
   - Consider implementing video quality settings for users with slower connections

5. **Fallback Mechanism:**
   - The app includes a fallback to open Jitsi in a new tab if the embedded version fails
   - This helps users with browser compatibility issues

### Troubleshooting

If users experience issues with video calls:

1. Ensure they've granted camera and microphone permissions
2. Check if their browser supports WebRTC (most modern browsers do)
3. Try the "Open in New Tab" option if the embedded version fails
4. For firewall issues, they may need to allow WebRTC traffic 

## Database Fixes and RLS Policies

AlgoMate uses Supabase's Row Level Security (RLS) policies to control access to data. The following fixes have been implemented to ensure proper functionality:

### Room Joining and Access Control

The platform now includes a comprehensive set of RLS policies and helper functions to manage room access:

1. **Room Visibility**: All rooms are visible to users for joining purposes, but only participants can modify room data.

2. **Safe Room Joining**: A `join_room` function handles all edge cases:
   - Checks if the room exists
   - Verifies if the user is already a participant
   - Ensures the room isn't full (max 2 participants)
   - Updates the participants array and user presence

3. **Duplicate Room Prevention**: The `check_room_exists` function prevents creating duplicate rooms with the same ID.

### Matchmaking System

The matchmaking system has been improved with:

1. **Queue Management**: Proper policies for the `match_queue` table allow users to add themselves and be visible to potential matches.

2. **Match Creation**: The `find_match_for_user` function:
   - Finds the oldest user in the queue
   - Creates a new room with both users
   - Removes both users from the queue
   - Sets up user presence for both participants

### User Presence Tracking

User presence is now automatically tracked:

1. **Sync Trigger**: A trigger on the `rooms` table automatically syncs participants to the `user_presence` table.

2. **Heartbeat Updates**: The `update_user_presence_with_heartbeat` function allows periodic updates of user activity.

3. **Cleanup**: Stale presence records are automatically cleaned up after 5 minutes of inactivity.

### Applying the Fixes

To apply all these fixes to your Supabase database:

1. Navigate to the Supabase dashboard for your project
2. Open the SQL Editor
3. Copy the contents of `scripts/fix-final-clean.sql`
4. Run the script in the SQL Editor

This will:
- Update table structures
- Create necessary RLS policies
- Add helper functions for room joining and matchmaking
- Set up triggers for user presence tracking
- Configure cleanup jobs for stale data

After applying these fixes, the following issues will be resolved:
- Room joining by code across different accounts
- Matchmaking between users
- User presence updates
- Video call visibility for authorized participants
- Robust room creation/join logic without duplicate key errors 

## Database Setup and Fixes

If you encounter issues with room joining, matchmaking, or user presence, run the SQL script in `scripts/algomate-db-fix.sql` in your Supabase SQL Editor. This script:

1. Fixes room joining via code by ensuring proper RLS policies
2. Enables matchmaking functionality with proper queue management
3. Implements user presence tracking with automatic cleanup
4. Creates helper functions for room operations and matchmaking

To apply the fix:
1. Open your Supabase project dashboard
2. Go to SQL Editor
3. Copy the contents of `scripts/algomate-db-fix.sql`
4. Run the script
5. Restart your application

The script handles all necessary table modifications, policy updates, and function creations to make the platform work correctly. 