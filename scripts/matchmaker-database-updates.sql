-- Additional SQL script to support the new Matchmaker fixes
-- Run this AFTER running algomate-db-fix.sql
-- This ensures our improved matchmaker.ts code works optimally

-- 1. First, let's add any missing columns to existing tables
-- Add missing columns to rooms table if they don't exist
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS status VARCHAR DEFAULT 'active';
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- If created_by is NULL for existing rooms, we need to handle this
UPDATE rooms SET created_by = (
  SELECT participants[1] 
  FROM rooms r2 
  WHERE r2.id = rooms.id 
  AND participants IS NOT NULL 
  AND array_length(participants, 1) > 0
) WHERE created_by IS NULL;

-- Ensure we have all the required tables with correct structure
CREATE TABLE IF NOT EXISTS rooms (
  id VARCHAR PRIMARY KEY,
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  participants UUID[] DEFAULT '{}',
  status VARCHAR DEFAULT 'active',
  is_active BOOLEAN DEFAULT true,
  question_id UUID REFERENCES questions(id),
  language VARCHAR DEFAULT 'javascript',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS match_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS user_presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  room_id VARCHAR REFERENCES rooms(id) ON DELETE CASCADE,
  last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, room_id)
);

-- 2. Create indexes for better performance (our new matchmaker relies on these)
-- Only create indexes after ensuring columns exist
DO $$
BEGIN
  -- Check if created_by column exists before creating index
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'created_by'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_rooms_created_by ON rooms(created_by);
  END IF;
  
  -- Check if status column exists before creating index
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'status'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_match_queue_joined_at ON match_queue(joined_at);
CREATE INDEX IF NOT EXISTS idx_match_queue_user_id ON match_queue(user_id);
CREATE INDEX IF NOT EXISTS idx_user_presence_room_id ON user_presence(room_id);
CREATE INDEX IF NOT EXISTS idx_user_presence_user_id ON user_presence(user_id);
CREATE INDEX IF NOT EXISTS idx_user_presence_last_active ON user_presence(last_active);

-- 3. Update the find_match_for_user function to work with our fallback system
CREATE OR REPLACE FUNCTION find_match_for_user(user_id_param UUID)
RETURNS JSONB AS $$
DECLARE
  matched_user_id UUID;
  room_id_var VARCHAR;
  has_created_by BOOLEAN;
BEGIN
  -- Check if created_by column exists
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'created_by'
  ) INTO has_created_by;

  -- Find the oldest user in the queue that isn't the current user
  SELECT user_id INTO matched_user_id
  FROM match_queue
  WHERE user_id != user_id_param
  ORDER BY joined_at ASC
  LIMIT 1;

  -- If no match found, return specific response format expected by our new code
  IF matched_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'no_match_found',
      'message', 'No other users in queue'
    );
  END IF;

  -- Generate a shorter room ID (8 characters like our generateRoomId utility)
  room_id_var := substring(encode(gen_random_bytes(4), 'hex'), 1, 8);

  -- Create a new room with both users (conditional on schema)
  IF has_created_by THEN
    INSERT INTO rooms (
      id,
      created_by,
      participants,
      status,
      is_active,
      created_at
    ) VALUES (
      room_id_var,
      user_id_param,
      ARRAY[user_id_param, matched_user_id],
      'active',
      true,
      NOW()
    );
  ELSE
    -- Fallback if created_by doesn't exist
    INSERT INTO rooms (
      id,
      participants,
      created_at
    ) VALUES (
      room_id_var,
      ARRAY[user_id_param, matched_user_id],
      NOW()
    );
  END IF;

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
    'matched_user_id', matched_user_id,
    'message', 'Match found and room created'
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'reason', 'database_error',
    'message', SQLERRM
  );
END;
$$ LANGUAGE plpgsql;

-- 4. Create a function to validate room creation (used by our new createRoom function)
CREATE OR REPLACE FUNCTION validate_room_creation(
  p_room_id VARCHAR,
  p_created_by UUID,
  p_guest_user_id UUID
)
RETURNS JSONB AS $$
BEGIN
  -- Check if room ID already exists
  IF EXISTS (SELECT 1 FROM rooms WHERE id = p_room_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room ID already exists'
    );
  END IF;

  -- Check if users exist in profiles
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_created_by) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Creator user not found'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_guest_user_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Guest user not found'
    );
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql;

-- 5. Create a function to safely remove users from match queue (supports our new timeout system)
CREATE OR REPLACE FUNCTION remove_user_from_queue(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  rows_affected INTEGER;
BEGIN
  DELETE FROM match_queue WHERE user_id = p_user_id;
  GET DIAGNOSTICS rows_affected = ROW_COUNT;
  
  RETURN jsonb_build_object(
    'success', true,
    'removed', rows_affected > 0,
    'message', CASE 
      WHEN rows_affected > 0 THEN 'User removed from queue'
      ELSE 'User was not in queue'
    END
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', SQLERRM
  );
END;
$$ LANGUAGE plpgsql;

-- 6. Create a function to get room status (useful for our improved error handling)
CREATE OR REPLACE FUNCTION get_room_status(p_room_id VARCHAR)
RETURNS JSONB AS $$
DECLARE
  room_record RECORD;
  has_created_by BOOLEAN;
BEGIN
  -- Check if created_by column exists
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'created_by'
  ) INTO has_created_by;

  IF has_created_by THEN
    SELECT 
      id,
      created_by,
      participants,
      status,
      is_active,
      created_at,
      array_length(participants, 1) as participant_count
    INTO room_record
    FROM rooms
    WHERE id = p_room_id;
  ELSE
    SELECT 
      id,
      participants,
      created_at,
      array_length(participants, 1) as participant_count
    INTO room_record
    FROM rooms
    WHERE id = p_room_id;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room not found'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'room', row_to_json(room_record)
  );
END;
$$ LANGUAGE plpgsql;

-- 7. Create a function to cleanup inactive rooms (supports our improved stability)
CREATE OR REPLACE FUNCTION cleanup_inactive_rooms()
RETURNS INTEGER AS $$
DECLARE
  cleanup_count INTEGER;
BEGIN
  -- Mark rooms as inactive if no users have been active for more than 30 minutes
  UPDATE rooms 
  SET is_active = false, status = 'inactive'
  WHERE is_active = true 
    AND NOT EXISTS (
      SELECT 1 FROM user_presence 
      WHERE user_presence.room_id = rooms.id 
        AND last_active > NOW() - INTERVAL '30 minutes'
    );
  
  GET DIAGNOSTICS cleanup_count = ROW_COUNT;
  
  -- Clean up user_presence records for inactive rooms
  DELETE FROM user_presence 
  WHERE room_id IN (
    SELECT id FROM rooms WHERE is_active = false
  );
  
  RETURN cleanup_count;
END;
$$ LANGUAGE plpgsql;

-- 8. Ensure profiles table exists and has proper structure
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR,
  display_name VARCHAR,
  avatar_url VARCHAR,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. Create RLS policies that work with our new matchmaker
DO $$
DECLARE
  has_created_by BOOLEAN;
BEGIN
  -- Check if created_by column exists
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'created_by'
  ) INTO has_created_by;

  -- Drop any existing policies that might conflict
  DROP POLICY IF EXISTS "matchmaker_rooms_select" ON rooms;
  DROP POLICY IF EXISTS "matchmaker_rooms_insert" ON rooms;
  DROP POLICY IF EXISTS "matchmaker_rooms_update" ON rooms;
  
  -- Create new policies optimized for our matchmaker
  IF has_created_by THEN
    CREATE POLICY "matchmaker_rooms_select" ON rooms
      FOR SELECT USING (
        auth.uid() = created_by OR 
        auth.uid() = ANY(participants)
      );
      
    CREATE POLICY "matchmaker_rooms_insert" ON rooms
      FOR INSERT WITH CHECK (
        auth.uid() = created_by OR
        auth.uid() = ANY(participants)
      );
      
    CREATE POLICY "matchmaker_rooms_update" ON rooms
      FOR UPDATE USING (
        auth.uid() = created_by OR 
        auth.uid() = ANY(participants)
      );
  ELSE
    -- Fallback policies if created_by doesn't exist
    CREATE POLICY "matchmaker_rooms_select" ON rooms
      FOR SELECT USING (
        auth.uid() = ANY(participants)
      );
      
    CREATE POLICY "matchmaker_rooms_insert" ON rooms
      FOR INSERT WITH CHECK (
        auth.uid() = ANY(participants)
      );
      
    CREATE POLICY "matchmaker_rooms_update" ON rooms
      FOR UPDATE USING (
        auth.uid() = ANY(participants)
      );
  END IF;
END $$;

-- 10. Add any missing columns that our new matchmaker might need
-- (Already done in step 1, but keeping this for reference)

-- Create trigger to update last_activity
CREATE OR REPLACE FUNCTION update_room_last_activity()
RETURNS TRIGGER AS $$
BEGIN
  -- Only update if last_activity column exists
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'last_activity'
  ) THEN
    NEW.last_activity = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_room_last_activity_trigger ON rooms;
CREATE TRIGGER update_room_last_activity_trigger
  BEFORE UPDATE ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION update_room_last_activity();

-- 11. Final verification query
DO $$
BEGIN
  RAISE NOTICE 'AlgoMate Matchmaker Database Setup Complete!';
  RAISE NOTICE 'Tables verified: rooms, match_queue, user_presence, profiles';
  RAISE NOTICE 'Functions created: find_match_for_user, validate_room_creation, remove_user_from_queue';
  RAISE NOTICE 'RLS policies updated for improved matchmaker compatibility';
  RAISE NOTICE 'Indexes created for optimal performance';
END $$;

-- 12. Enhanced room joining function with better validation and error handling
CREATE OR REPLACE FUNCTION join_room_enhanced(
  p_room_id VARCHAR,
  p_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_room_record RECORD;
  v_user_exists BOOLEAN;
  v_is_participant BOOLEAN;
  v_participant_count INTEGER;
  v_room_status VARCHAR;
  v_is_active BOOLEAN;
BEGIN
  -- Check if user exists in profiles
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = p_user_id
  ) INTO v_user_exists;
  
  IF NOT v_user_exists THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'User profile not found'
    );
  END IF;

  -- Get comprehensive room information
  SELECT 
    id,
    participants,
    status,
    is_active,
    COALESCE(array_length(participants, 1), 0) as participant_count,
    EXISTS(SELECT 1 WHERE p_user_id = ANY(participants)) as is_user_participant
  INTO v_room_record
  FROM rooms
  WHERE id = p_room_id;

  -- If room doesn't exist, return error
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room not found'
    );
  END IF;

  -- Extract values for easier access
  v_participant_count := v_room_record.participant_count;
  v_is_participant := v_room_record.is_user_participant;
  v_room_status := COALESCE(v_room_record.status, 'active');
  v_is_active := COALESCE(v_room_record.is_active, true);

  -- Check if room is inactive
  IF NOT v_is_active OR v_room_status != 'active' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room is not active'
    );
  END IF;

  -- If user is already a participant, return success
  IF v_is_participant THEN
    -- Update presence to show they're active
    INSERT INTO user_presence (user_id, room_id, last_active)
    VALUES (p_user_id, p_room_id, NOW())
    ON CONFLICT (user_id, room_id)
    DO UPDATE SET last_active = NOW();
    
    RETURN jsonb_build_object(
      'success', true,
      'message', 'Already a participant',
      'participant_count', v_participant_count
    );
  END IF;

  -- If room is full, return error
  IF v_participant_count >= 2 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room is full',
      'participant_count', v_participant_count
    );
  END IF;

  -- Check if user is already in another active room
  IF EXISTS (
    SELECT 1 FROM rooms r
    WHERE r.id != p_room_id 
      AND r.is_active = true 
      AND p_user_id = ANY(r.participants)
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'User is already in another active room'
    );
  END IF;

  -- Add user to participants
  UPDATE rooms
  SET participants = array_append(participants, p_user_id),
      last_activity = NOW()
  WHERE id = p_room_id;

  -- Insert into user_presence
  INSERT INTO user_presence (user_id, room_id, last_active)
  VALUES (p_user_id, p_room_id, NOW())
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();

  -- Remove user from match queue if they were there
  DELETE FROM match_queue WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Successfully joined room',
    'participant_count', v_participant_count + 1
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', 'Database error: ' || SQLERRM
  );
END;
$$ LANGUAGE plpgsql;

-- 13. Enhanced room creation with comprehensive validation
CREATE OR REPLACE FUNCTION create_room_enhanced(
  p_room_id VARCHAR,
  p_host_user_id UUID,
  p_guest_user_id UUID DEFAULT NULL,
  p_question_id UUID DEFAULT NULL,
  p_language VARCHAR DEFAULT 'javascript'
)
RETURNS JSONB AS $$
DECLARE
  v_host_exists BOOLEAN;
  v_guest_exists BOOLEAN;
  v_room_exists BOOLEAN;
  v_participants UUID[];
BEGIN
  -- Validate input parameters
  IF p_room_id IS NULL OR LENGTH(p_room_id) = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room ID is required'
    );
  END IF;
  
  IF p_host_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Host user ID is required'
    );
  END IF;
  
  IF p_guest_user_id IS NOT NULL AND p_host_user_id = p_guest_user_id THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Host and guest cannot be the same user'
    );
  END IF;

  -- Check if room ID already exists
  SELECT EXISTS (
    SELECT 1 FROM rooms WHERE id = p_room_id
  ) INTO v_room_exists;
  
  IF v_room_exists THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Room ID already exists'
    );
  END IF;

  -- Check if host user exists
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = p_host_user_id
  ) INTO v_host_exists;
  
  IF NOT v_host_exists THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Host user profile not found'
    );
  END IF;

  -- Check if guest user exists (if provided)
  IF p_guest_user_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM profiles WHERE id = p_guest_user_id
    ) INTO v_guest_exists;
    
    IF NOT v_guest_exists THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Guest user profile not found'
      );
    END IF;
  END IF;

  -- Check if host is already in another active room
  IF EXISTS (
    SELECT 1 FROM rooms 
    WHERE is_active = true AND p_host_user_id = ANY(participants)
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Host user is already in an active room'
    );
  END IF;

  -- Check if guest is already in another active room (if provided)
  IF p_guest_user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM rooms 
    WHERE is_active = true AND p_guest_user_id = ANY(participants)
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Guest user is already in an active room'
    );
  END IF;

  -- Build participants array
  IF p_guest_user_id IS NOT NULL THEN
    v_participants := ARRAY[p_host_user_id, p_guest_user_id];
  ELSE
    v_participants := ARRAY[p_host_user_id];
  END IF;

  -- Create the room
  INSERT INTO rooms (
    id,
    created_by,
    participants,
    status,
    is_active,
    question_id,
    language,
    created_at,
    last_activity
  ) VALUES (
    p_room_id,
    p_host_user_id,
    v_participants,
    'active',
    true,
    p_question_id,
    p_language,
    NOW(),
    NOW()
  );

  -- Add users to user_presence
  INSERT INTO user_presence (user_id, room_id, last_active)
  SELECT unnest(v_participants), p_room_id, NOW()
  ON CONFLICT (user_id, room_id)
  DO UPDATE SET last_active = NOW();

  -- Remove users from match queue if they were there
  DELETE FROM match_queue WHERE user_id = ANY(v_participants);

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Room created successfully',
    'room_id', p_room_id,
    'participant_count', array_length(v_participants, 1)
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', 'Database error: ' || SQLERRM
  );
END;
$$ LANGUAGE plpgsql;

-- 14. Function to check user availability for room operations
CREATE OR REPLACE FUNCTION check_user_availability(
  p_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_user_exists BOOLEAN;
  v_in_active_room BOOLEAN;
  v_in_queue BOOLEAN;
  v_active_room_id VARCHAR;
BEGIN
  -- Check if user exists
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = p_user_id
  ) INTO v_user_exists;
  
  IF NOT v_user_exists THEN
    RETURN jsonb_build_object(
      'success', false,
      'available', false,
      'error', 'User profile not found'
    );
  END IF;

  -- Check if user is in an active room
  SELECT 
    EXISTS(SELECT 1 FROM rooms WHERE is_active = true AND p_user_id = ANY(participants)),
    COALESCE((SELECT id FROM rooms WHERE is_active = true AND p_user_id = ANY(participants) LIMIT 1), '')
  INTO v_in_active_room, v_active_room_id;

  -- Check if user is in matchmaking queue
  SELECT EXISTS (
    SELECT 1 FROM match_queue WHERE user_id = p_user_id
  ) INTO v_in_queue;

  RETURN jsonb_build_object(
    'success', true,
    'available', NOT v_in_active_room,
    'user_exists', v_user_exists,
    'in_active_room', v_in_active_room,
    'active_room_id', v_active_room_id,
    'in_queue', v_in_queue
  );
END;
$$ LANGUAGE plpgsql;
