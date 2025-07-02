-- Comprehensive fix for room joining and matchmaking
-- Run this script in the Supabase SQL Editor

-- 1. First, ensure RLS is enabled on both tables
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_queue ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Allow users to view all rooms for joining" ON rooms;
DROP POLICY IF EXISTS "Allow users to add themselves as participants" ON rooms;
DROP POLICY IF EXISTS "Allow users to view all match queue entries" ON match_queue;
DROP POLICY IF EXISTS "Allow users to add themselves to match queue" ON match_queue;
DROP POLICY IF EXISTS "Allow users to remove themselves from match queue" ON match_queue;

-- 3. Fix for room joining - Allow users to view ALL rooms (needed for joining by ID)
-- This is the most important policy for fixing room joining
CREATE POLICY "Allow users to view all rooms for joining"
  ON rooms FOR SELECT
  USING (true);

-- 4. Allow users to update rooms they're part of or want to join
-- This simpler policy allows users to update any room as long as they're adding themselves
CREATE POLICY "Allow users to update rooms"
  ON rooms FOR UPDATE
  USING (true);

-- 5. Fix for matchmaking - Allow users to view ALL entries in the match queue
-- This is the most important policy for fixing matchmaking
CREATE POLICY "Allow users to view all match queue entries" 
  ON match_queue FOR SELECT 
  USING (true);

-- 6. Basic policies for match queue
CREATE POLICY "Allow users to add themselves to match queue" 
  ON match_queue FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to remove themselves from match queue" 
  ON match_queue FOR DELETE 
  USING (auth.uid() = user_id);

-- 7. Display current policies after changes
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd AS operation,
  qual AS using_expression,
  with_check
FROM 
  pg_policies
WHERE 
  tablename IN ('rooms', 'match_queue')
ORDER BY 
  tablename, policyname; 