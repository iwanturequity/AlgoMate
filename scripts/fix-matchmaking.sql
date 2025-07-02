-- Fix for matchmaking policies and function
-- Run this script in the Supabase SQL Editor

-- 1. First, let's ensure the match_queue table has the right structure
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'match_queue'
  ) THEN
    CREATE TABLE match_queue (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL UNIQUE,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES auth.users(id)
    );
    
    RAISE NOTICE 'Created match_queue table';
  END IF;
END $$;

-- 2. Ensure RLS is enabled on match_queue
ALTER TABLE match_queue ENABLE ROW LEVEL SECURITY;

-- 3. Drop existing policies for match_queue
DROP POLICY IF EXISTS "Allow users to view their own queue entries" ON match_queue;
DROP POLICY IF EXISTS "Allow users to create queue entries" ON match_queue;
DROP POLICY IF EXISTS "Allow users to update their own queue entries" ON match_queue;
DROP POLICY IF EXISTS "Allow users to delete their own queue entries" ON match_queue;
DROP POLICY IF EXISTS "Allow service role to view all queue entries" ON match_queue;

-- 4. Create proper policies for matchmaking
-- Allow users to view ALL entries in the match queue (needed for matchmaking)
CREATE POLICY "Allow users to view all match queue entries" 
  ON match_queue FOR SELECT 
  USING (true);

-- Allow users to add themselves to the queue
CREATE POLICY "Allow users to add themselves to match queue" 
  ON match_queue FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

-- Allow users to remove themselves from the queue
CREATE POLICY "Allow users to remove themselves from match queue" 
  ON match_queue FOR DELETE 
  USING (auth.uid() = user_id);

-- Allow users to update their own entries (not really needed but for completeness)
CREATE POLICY "Allow users to update their own match queue entries" 
  ON match_queue FOR UPDATE 
  USING (auth.uid() = user_id);

-- 5. Create a function to find a match safely
CREATE OR REPLACE FUNCTION find_match_for_user(user_id_param UUID)
RETURNS JSONB
SECURITY DEFINER
AS $$
DECLARE
  matched_user_id UUID;
  room_id_var VARCHAR;
  result JSONB;
BEGIN
  -- Find the oldest user in the queue that isn't the current user
  SELECT user_id INTO matched_user_id
  FROM match_queue
  WHERE user_id != user_id_param
  ORDER BY joined_at ASC
  LIMIT 1;
  
  -- If no match found, return null result
  IF matched_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'no_match_found');
  END IF;
  
  -- Generate a room ID (must be done in application code)
  -- For SQL we'll use a simple UUID string
  room_id_var := REPLACE(gen_random_uuid()::TEXT, '-', '')::VARCHAR;
  
  -- Create a new room with both users
  INSERT INTO rooms (
    id, 
    created_by,
    participants,
    created_at
  ) VALUES (
    room_id_var,
    user_id_param,
    ARRAY[user_id_param, matched_user_id],
    NOW()
  );
  
  -- Remove both users from the queue
  DELETE FROM match_queue 
  WHERE user_id IN (user_id_param, matched_user_id);
  
  -- Return the result
  RETURN jsonb_build_object(
    'success', true,
    'room_id', room_id_var,
    'matched_user_id', matched_user_id
  );
  
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'reason', 'error',
    'message', SQLERRM
  );
END;
$$ LANGUAGE plpgsql;

-- 6. Enable realtime for match_queue table
BEGIN;
  -- Check if publication exists
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    -- Add table to existing publication if not already included
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'match_queue'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE match_queue;
    END IF;
  ELSE
    -- Create new publication if it doesn't exist
    CREATE PUBLICATION supabase_realtime FOR TABLE match_queue;
  END IF;
COMMIT; 