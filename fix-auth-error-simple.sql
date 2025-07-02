-- Fix for "Database error saving new user" with Magic Link authentication
-- Run this script in the Supabase SQL Editor

-- Create the INSERT policy for profiles
DROP POLICY IF EXISTS "Authenticated users can insert their profile" ON profiles;
CREATE POLICY "Authenticated users can insert their profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Verify RLS policies for profiles table
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  cmd AS operation
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Verify that the trigger exists
SELECT 
  trigger_name,
  event_manipulation
FROM information_schema.triggers
WHERE event_object_table = 'users'
  AND event_object_schema = 'auth'
  AND trigger_name = 'create_profile_after_signup'; 