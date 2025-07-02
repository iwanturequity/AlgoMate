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
CREATE OR REPLACE TRIGGER create_profile_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION create_profile_for_user();

-- Create rooms table
CREATE TABLE rooms (
  id VARCHAR PRIMARY KEY,
  created_by UUID NOT NULL,
  participants UUID[] DEFAULT '{}',
  question_id UUID,
  language VARCHAR,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_created_by FOREIGN KEY (created_by) REFERENCES auth.users(id),
  CONSTRAINT fk_question FOREIGN KEY (question_id) REFERENCES questions(id)
);

-- Create match_queue table
CREATE TABLE match_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES auth.users(id)
);

-- Create questions table
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  category VARCHAR NOT NULL,
  starter_code JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create messages table for chat
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id VARCHAR NOT NULL,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES auth.users(id)
);

-- Create user_presence table for tracking user activity
CREATE TABLE user_presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  room_id VARCHAR NOT NULL,
  last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT fk_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT unique_user_room UNIQUE (user_id, room_id)
);

-- Create Realtime publication
BEGIN;
  -- Enable the realtime functionality
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime FOR TABLE rooms, match_queue, messages, user_presence, profiles;
COMMIT;

-- Create row level security policies
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- RLS policies for rooms
CREATE POLICY "Allow users to view rooms they're part of"
  ON rooms FOR SELECT
  USING (auth.uid() = created_by OR auth.uid() = ANY(participants));

CREATE POLICY "Allow users to create rooms"
  ON rooms FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Allow participants to update room"
  ON rooms FOR UPDATE
  USING (auth.uid() = created_by OR auth.uid() = ANY(participants));

-- RLS policies for match_queue
CREATE POLICY "Allow users to view their own queue entries"
  ON match_queue FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Allow users to create queue entries"
  ON match_queue FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own queue entries"
  ON match_queue FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Allow users to delete their own queue entries"
  ON match_queue FOR DELETE
  USING (auth.uid() = user_id);

-- Allow service role to view all queue entries for matchmaking
CREATE POLICY "Allow service role to view all queue entries"
  ON match_queue FOR SELECT
  USING (true);

-- RLS policies for questions
CREATE POLICY "Allow all users to view questions"
  ON questions FOR SELECT
  USING (true);

-- RLS policies for messages
CREATE POLICY "Allow room participants to view messages"
  ON messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM rooms
    WHERE rooms.id = messages.room_id
    AND (rooms.created_by = auth.uid() OR auth.uid() = ANY(rooms.participants))
  ));

CREATE POLICY "Allow room participants to create messages"
  ON messages FOR INSERT
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.id = messages.room_id
      AND (rooms.created_by = auth.uid() OR auth.uid() = ANY(rooms.participants))
    )
  );

-- RLS policies for user_presence
CREATE POLICY "Allow users to view presence in rooms they're part of"
  ON user_presence FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM rooms
    WHERE rooms.id = user_presence.room_id
    AND (rooms.created_by = auth.uid() OR auth.uid() = ANY(rooms.participants))
  ));

CREATE POLICY "Allow users to update their own presence"
  ON user_presence FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own presence"
  ON user_presence FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS policies for profiles
CREATE POLICY "Users can view any profile"
  ON profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Authenticated users can insert their profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Add function to clean up stale match queue entries
CREATE OR REPLACE FUNCTION cleanup_stale_match_queue()
RETURNS void AS $$
BEGIN
  DELETE FROM match_queue
  WHERE joined_at < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql;

-- Add function to update user presence
CREATE OR REPLACE FUNCTION update_user_presence(p_user_id UUID, p_room_id VARCHAR)
RETURNS void AS $$
BEGIN
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES (p_user_id, p_room_id, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();
END;
$$ LANGUAGE plpgsql; 