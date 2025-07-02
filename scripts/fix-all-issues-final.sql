-- Comprehensive fix for room joining, matchmaking, and user presence
-- Run this script in the Supabase SQL Editor

-- 1. First, ensure tables have the right structure
DO $$
BEGIN
  -- Modify rooms table to ensure it has the right structure
  ALTER TABLE rooms
    ADD COLUMN IF NOT EXISTS participants UUID[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS question_id UUID,
    ADD COLUMN IF NOT EXISTS language VARCHAR;

  -- Add foreign key for question_id if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.constraint_column_usage 
    WHERE table_name = 'rooms' AND column_name = 'question_id'
  ) THEN
    ALTER TABLE rooms
      ADD CONSTRAINT fk_question_id FOREIGN KEY (question_id) REFERENCES questions(id);
  END IF;
END $$;

-- 2. Ensure RLS is enabled on all relevant tables
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;

-- 3. Drop ALL existing policies to avoid conflicts
DO $$
DECLARE
  policy_record RECORD;
BEGIN
  -- Drop all policies on rooms table
  FOR policy_record IN 
    SELECT policyname FROM pg_policies WHERE tablename = 'rooms'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON rooms', policy_record.policyname);
  END LOOP;
  
  -- Drop all policies on match_queue table
  FOR policy_record IN 
    SELECT policyname FROM pg_policies WHERE tablename = 'match_queue'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON match_queue', policy_record.policyname);
  END LOOP;
  
  -- Drop all policies on user_presence table
  FOR policy_record IN 
    SELECT policyname FROM pg_policies WHERE tablename = 'user_presence'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON user_presence', policy_record.policyname);
  END LOOP;
END $$;

-- 4. Create proper policies for room access
-- Allow users to view rooms they're part of OR rooms they're trying to join
CREATE POLICY "Allow users to view rooms"
  ON rooms FOR SELECT
  USING (true);  -- Allow viewing all rooms for joining

-- Allow users to create rooms
CREATE POLICY "Allow users to create rooms"
  ON rooms FOR INSERT
  WITH CHECK (auth.uid() = host_user_id);

-- Allow users to update rooms they're part of
CREATE POLICY "Allow users to update rooms"
  ON rooms FOR UPDATE
  USING (
    auth.uid() = host_user_id OR 
    auth.uid() = ANY(participants) OR
    -- Also allow users to join a room by adding themselves to participants
    EXISTS (
      SELECT 1 FROM rooms r 
      WHERE r.id = rooms.id 
      AND array_length(r.participants, 1) < 2
    )
  );

-- 5. Fix match queue policies
-- Allow users to view all entries for matchmaking
CREATE POLICY "Allow users to view all match queue entries"
  ON match_queue FOR SELECT
  USING (true);

-- Allow users to add themselves to queue
CREATE POLICY "Allow users to add themselves to match queue"
  ON match_queue FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Allow users to remove themselves from queue
CREATE POLICY "Allow users to remove themselves from match queue"
  ON match_queue FOR DELETE
  USING (auth.uid() = user_id);

-- 6. Fix user presence policies
-- Allow users to view presence for rooms they're part of
CREATE POLICY "Allow users to view presence in rooms they're part of"
  ON user_presence FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM rooms
    WHERE rooms.id = user_presence.room_id
    AND (rooms.host_user_id = auth.uid() OR auth.uid() = ANY(rooms.participants))
  ));

-- Allow users to update their own presence
CREATE POLICY "Allow users to insert their presence"
  ON user_presence FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own presence"
  ON user_presence FOR UPDATE
  USING (auth.uid() = user_id);

-- 7. Create function to check if room exists (used to prevent duplicate room creation)
CREATE OR REPLACE FUNCTION check_room_exists(room_id_param VARCHAR)
RETURNS INTEGER AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::INTEGER 
    FROM rooms 
    WHERE id = room_id_param
  );
END;
$$ LANGUAGE plpgsql;

-- 8. Create function to safely join a room
CREATE OR REPLACE FUNCTION join_room(
  p_room_id VARCHAR,
  p_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_room_exists INTEGER;
  v_is_participant BOOLEAN;
  v_participant_count INTEGER;
BEGIN
  -- Check if room exists
  SELECT COUNT(*), 
         EXISTS(SELECT 1 WHERE p_user_id = ANY(participants)),
         COALESCE(array_length(participants, 1), 0)
  INTO v_room_exists, v_is_participant, v_participant_count
  FROM rooms
  WHERE id = p_room_id;

  -- If room doesn't exist, return error
  IF v_room_exists = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room not found'
    );
  END IF;

  -- If user is already a participant, return success
  IF v_is_participant THEN
    RETURN jsonb_build_object(
      'success', true,
      'message', 'Already a participant'
    );
  END IF;

  -- If room is full, return error
  IF v_participant_count >= 2 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room is full'
    );
  END IF;

  -- Add user to participants
  UPDATE rooms
  SET participants = array_append(participants, p_user_id)
  WHERE id = p_room_id;

  -- Insert into user_presence
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES (p_user_id, p_room_id, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Successfully joined room'
  );
END;
$$ LANGUAGE plpgsql;

-- 9. Create function to find match and create room
CREATE OR REPLACE FUNCTION find_match_for_user(user_id_param UUID)
RETURNS JSONB AS $$
DECLARE
  matched_user_id UUID;
  room_id_var VARCHAR;
BEGIN
  -- Find the oldest user in the queue that isn't the current user
  SELECT user_id INTO matched_user_id
  FROM match_queue
  WHERE user_id != user_id_param
  ORDER BY joined_at ASC
  LIMIT 1;

  -- If no match found, return null result
  IF matched_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'no_match_found'
    );
  END IF;

  -- Generate a room ID
  room_id_var := encode(gen_random_bytes(8), 'hex');

  -- Create a new room with both users
  INSERT INTO rooms (
    id,
    host_user_id,
    participants,
    is_active,
    created_at
  ) VALUES (
    room_id_var,
    user_id_param,
    ARRAY[user_id_param, matched_user_id],
    true,
    NOW()
  );

  -- Add both users to user_presence
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES 
    (user_id_param, room_id_var, NOW()),
    (matched_user_id, room_id_var, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();

  -- Remove both users from the queue
  DELETE FROM match_queue
  WHERE user_id IN (user_id_param, matched_user_id);

  RETURN jsonb_build_object(
    'success', true,
    'room_id', room_id_var,
    'matched_user_id', matched_user_id
  );
END;
$$ LANGUAGE plpgsql;

-- 10. Create function to update user presence
CREATE OR REPLACE FUNCTION update_user_presence(
  p_user_id UUID,
  p_room_id VARCHAR
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES (p_user_id, p_room_id, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();
END;
$$ LANGUAGE plpgsql;

-- 11. Create function to clean up stale presence
CREATE OR REPLACE FUNCTION cleanup_stale_presence()
RETURNS void AS $$
BEGIN
  -- Remove presence records older than 5 minutes
  DELETE FROM user_presence
  WHERE last_active < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql;

-- 12. Create function to clean up stale match queue entries
CREATE OR REPLACE FUNCTION cleanup_stale_match_queue()
RETURNS void AS $$
BEGIN
  -- Remove match queue entries older than 5 minutes
  DELETE FROM match_queue
  WHERE joined_at < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql;

-- 13. Create cron job for cleanup (requires pg_cron extension)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) THEN
    -- Remove existing jobs if they exist
    PERFORM cron.unschedule('cleanup-stale-presence');
    PERFORM cron.unschedule('cleanup-stale-match-queue');
    
    -- Schedule cleanup jobs
    PERFORM cron.schedule(
      'cleanup-stale-presence',
      '* * * * *',  -- Every minute
      'SELECT cleanup_stale_presence()'
    );
    
    PERFORM cron.schedule(
      'cleanup-stale-match-queue',
      '* * * * *',  -- Every minute
      'SELECT cleanup_stale_match_queue()'
    );
  END IF;
END $$; 