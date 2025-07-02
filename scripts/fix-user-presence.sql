-- Fix for user_presence table not updating correctly
-- Run this script in the Supabase SQL Editor

-- 1. Make sure the user_presence table exists and has the right structure
DO $$
BEGIN
  -- Create user_presence table if it doesn't exist
  CREATE TABLE IF NOT EXISTS user_presence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    room_id VARCHAR NOT NULL,
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES auth.users(id),
    CONSTRAINT fk_room FOREIGN KEY (room_id) REFERENCES rooms(id),
    CONSTRAINT unique_user_room UNIQUE (user_id, room_id)
  );
END $$;

-- 2. Create a function to handle presence events from Supabase Realtime
CREATE OR REPLACE FUNCTION handle_presence_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert or update user_presence when a user joins a room
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    INSERT INTO user_presence (user_id, room_id, last_active)
    VALUES (NEW.user_id, NEW.room_id, NOW())
    ON CONFLICT (user_id, room_id)
    DO UPDATE SET last_active = NOW();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Create a function to sync presence from rooms table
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

-- 4. Create a trigger on the rooms table to sync participants to presence
DROP TRIGGER IF EXISTS sync_room_participants_trigger ON rooms;
CREATE TRIGGER sync_room_participants_trigger
AFTER INSERT OR UPDATE OF participants ON rooms
FOR EACH ROW
EXECUTE FUNCTION sync_room_participants_to_presence();

-- 5. Create a function to update user presence with heartbeat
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

-- 6. Create a function to periodically clean up stale presence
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

-- 7. Schedule the cleanup function to run periodically
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) THEN
    -- Remove existing job if it exists
    PERFORM cron.unschedule('cleanup-stale-presence-and-update-rooms');
    
    -- Schedule cleanup job
    PERFORM cron.schedule(
      'cleanup-stale-presence-and-update-rooms',
      '* * * * *',  -- Every minute
      'SELECT cleanup_stale_presence_and_update_rooms()'
    );
  END IF;
END $$;

-- 8. Make sure the user_presence table is included in the Realtime publication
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
END $$; 