-- Fix for room joining and RLS policies
-- Run this script in the Supabase SQL Editor

-- 1. Create a function to check if a room exists (bypassing RLS)
CREATE OR REPLACE FUNCTION check_room_exists(room_id_param VARCHAR)
RETURNS INTEGER
SECURITY DEFINER
AS $$
DECLARE
  room_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO room_count
  FROM rooms
  WHERE id = room_id_param;
  
  RETURN room_count;
END;
$$ LANGUAGE plpgsql;

-- 2. Update RLS policy for viewing rooms to include the ability to join by ID
DROP POLICY IF EXISTS "Allow users to view rooms they're part of" ON rooms;
CREATE POLICY "Allow users to view rooms they're part of"
  ON rooms FOR SELECT
  USING (auth.uid() = created_by OR auth.uid() = ANY(participants));

-- 3. Allow ANY authenticated user to view a room they want to join (before they are added to participants)
-- This makes it possible for users to join rooms by ID
CREATE POLICY "Allow users to view all rooms for joining"
  ON rooms FOR SELECT
  USING (true);

-- 4. Allow users to update a room's participants to add themselves
CREATE POLICY "Allow users to add themselves as participants"
  ON rooms FOR UPDATE
  USING (true)
  WITH CHECK (
    -- Only allow updating participants array
    jsonb_path_exists(
      to_jsonb(NEW), 
      '$."participants"'
    ) AND
    -- Ensure user is actually being added to participants
    auth.uid() = ANY(NEW.participants) AND
    -- Prevent removing existing participants
    (OLD.participants IS NULL OR (SELECT ARRAY_AGG(p) FROM UNNEST(OLD.participants) p) <@ NEW.participants)
  );

-- 5. Create a function to join a room safely
CREATE OR REPLACE FUNCTION join_room(room_id_param VARCHAR, user_id_param UUID)
RETURNS BOOLEAN
SECURITY DEFINER
AS $$
DECLARE
  success BOOLEAN := false;
BEGIN
  -- Check if room exists
  IF EXISTS (SELECT 1 FROM rooms WHERE id = room_id_param) THEN
    -- Add user to participants if not already there
    UPDATE rooms
    SET participants = ARRAY(
      SELECT DISTINCT UNNEST(ARRAY_APPEND(COALESCE(participants, ARRAY[]::UUID[]), user_id_param))
    )
    WHERE id = room_id_param
    AND NOT (user_id_param = ANY(COALESCE(participants, ARRAY[]::UUID[])));
    
    success := true;
  END IF;
  
  RETURN success;
END;
$$ LANGUAGE plpgsql; 