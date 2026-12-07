-- Comprehensive fix for room joining, matchmaking, and user presence
-- Run this script in the Supabase SQL Editor

-- AlgoMate Platform - Complete Database Fix
-- Fixes issues with:
--  1. Room joining via code
--  2. Matchmaking functionality
--  3. User presence tracking
--  4. RLS policies for proper authorization
-- Run this script in the Supabase SQL Editor

-- 1. First, ensure tables have the right structure
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS participants UUID[] DEFAULT '{}';
  
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
  
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS question_id UUID;
  
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS language VARCHAR;

-- Only add foreign key if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_question_id' AND table_name = 'rooms'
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
CREATE POLICY "Allow users to view rooms"
  ON rooms FOR SELECT
  USING (true);  -- Allow viewing all rooms for joining

CREATE POLICY "Allow users to create rooms"
  ON rooms FOR INSERT
  WITH CHECK (auth.uid() = host_user_id);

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
CREATE POLICY "Allow users to view all match queue entries"
  ON match_queue FOR SELECT
  USING (true);

CREATE POLICY "Allow users to add themselves to match queue"
  ON match_queue FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to remove themselves from match queue"
  ON match_queue FOR DELETE
  USING (auth.uid() = user_id);

-- 6. Fix user presence policies
CREATE POLICY "Allow users to view presence in rooms they're part of"
  ON user_presence FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM rooms
    WHERE rooms.id = user_presence.room_id
    AND (rooms.host_user_id = auth.uid() OR auth.uid() = ANY(rooms.participants))
  ));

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

-- Create function to create a room
CREATE OR REPLACE FUNCTION create_room(
  p_room_id VARCHAR,
  p_host_user_id UUID
)
RETURNS JSONB AS $$
BEGIN
  -- Check if room already exists
  IF EXISTS (SELECT 1 FROM rooms WHERE id = p_room_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room already exists'
    );
  END IF;

  -- Create the room
  INSERT INTO rooms (
    id,
    host_user_id,
    participants,
    created_at,
    is_active
  ) VALUES (
    p_room_id,
    p_host_user_id,
    ARRAY[p_host_user_id],
    NOW(),
    true
  );

  -- Add host to user_presence
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES (p_host_user_id, p_room_id, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Room created successfully'
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', SQLERRM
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

-- 10. Create function to sync presence from rooms table
CREATE OR REPLACE FUNCTION sync_room_participants_to_presence()
RETURNS TRIGGER AS $$
DECLARE
  participant_id UUID;
BEGIN
  -- For each participant in the room, ensure they have a presence record
  IF NEW.participants IS NOT NULL THEN
    FOREACH participant_id IN ARRAY NEW.participants
    LOOP
      INSERT INTO user_presence (user_id, room_id, last_active)
      VALUES (participant_id, NEW.id, NOW())
      ON CONFLICT (user_id, room_id)
      DO UPDATE SET last_active = NOW();
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 11. Create a trigger on the rooms table to sync participants to presence
DROP TRIGGER IF EXISTS sync_room_participants_trigger ON rooms;
CREATE TRIGGER sync_room_participants_trigger
AFTER INSERT OR UPDATE OF participants ON rooms
FOR EACH ROW
EXECUTE FUNCTION sync_room_participants_to_presence();

-- 12. Create function to update user presence with heartbeat
CREATE OR REPLACE FUNCTION update_user_presence_with_heartbeat(
  p_user_id UUID,
  p_room_id VARCHAR
)
RETURNS VOID AS $$
BEGIN
  -- Update user presence
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES (p_user_id, p_room_id, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();
  
  -- Also ensure the user is in the room's participants array
  UPDATE rooms
  SET participants = array_append(participants, p_user_id)
  WHERE id = p_room_id AND NOT (p_user_id = ANY(participants));
END;
$$ LANGUAGE plpgsql;

-- Create backward compatibility alias
CREATE OR REPLACE FUNCTION update_user_presence(
  p_user_id UUID,
  p_room_id VARCHAR
)
RETURNS VOID AS $$
BEGIN
  -- Call the new function
  PERFORM update_user_presence_with_heartbeat(p_user_id, p_room_id);
  RETURN;
END;
$$ LANGUAGE plpgsql;

-- 13. Create function to periodically clean up stale presence
CREATE OR REPLACE FUNCTION cleanup_stale_presence_and_update_rooms()
RETURNS void AS $$
DECLARE
  stale_record RECORD;
BEGIN
  -- Find stale presence records
  FOR stale_record IN
    SELECT user_id, room_id
    FROM user_presence
    WHERE last_active < NOW() - INTERVAL '5 minutes'
  LOOP
    -- Remove user from room participants array
    UPDATE rooms
    SET participants = array_remove(participants, stale_record.user_id)
    WHERE id = stale_record.room_id AND stale_record.user_id = ANY(participants);
    
    -- Delete the presence record
    DELETE FROM user_presence
    WHERE user_id = stale_record.user_id AND room_id = stale_record.room_id;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- For backward compatibility
CREATE OR REPLACE FUNCTION cleanup_stale_presence()
RETURNS void AS $$
BEGIN
  -- Call the new function
  PERFORM cleanup_stale_presence_and_update_rooms();
  RETURN;
END;
$$ LANGUAGE plpgsql;

-- 14. Create function to clean up stale match queue entries
CREATE OR REPLACE FUNCTION cleanup_stale_match_queue()
RETURNS void AS $$
BEGIN
  -- Remove match queue entries older than 5 minutes
  DELETE FROM match_queue
  WHERE joined_at < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql;

-- 15. Schedule the cleanup functions to run periodically
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) THEN
    -- Remove existing jobs if they exist
    BEGIN
      PERFORM cron.unschedule('cleanup-stale-presence-and-update-rooms');
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
    
    BEGIN
      PERFORM cron.unschedule('cleanup-stale-match-queue');
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
    
    -- Schedule cleanup jobs
    BEGIN
      PERFORM cron.schedule(
        'cleanup-stale-presence-and-update-rooms',
        '* * * * *',  -- Every minute
        'SELECT cleanup_stale_presence_and_update_rooms()'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
    
    BEGIN
      PERFORM cron.schedule(
        'cleanup-stale-match-queue',
        '* * * * *',  -- Every minute
        'SELECT cleanup_stale_match_queue()'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;
END $$;

-- 16. Make sure the user_presence table is included in the Realtime publication
DO $$
BEGIN
  -- Check if the publication exists
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    -- Add user_presence to the publication if not already included
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' AND tablename = 'user_presence'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE user_presence;
    END IF;
  ELSE
    -- Create the publication if it doesn't exist
    CREATE PUBLICATION supabase_realtime FOR TABLE rooms, match_queue, messages, user_presence, profiles;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$; 