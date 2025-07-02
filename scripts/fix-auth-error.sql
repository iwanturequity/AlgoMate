-- Fix for "Database error saving new user" with Magic Link authentication
-- Run this script in the Supabase SQL Editor

-- Check if the INSERT policy already exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'profiles' 
    AND operation = 'INSERT' 
    AND policyname = 'Authenticated users can insert their profile'
  ) THEN
    -- Create the INSERT policy for profiles
    CREATE POLICY "Authenticated users can insert their profile"
      ON profiles FOR INSERT
      WITH CHECK (auth.uid() = id);
      
    RAISE NOTICE 'INSERT policy created successfully';
  ELSE
    RAISE NOTICE 'INSERT policy already exists';
  END IF;
END $$;

-- Verify RLS policies for profiles table
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  permissive, 
  roles, 
  cmd AS operation, 
  qual AS using_expression, 
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Verify that the trigger exists
SELECT 
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'users'
  AND event_object_schema = 'auth'
  AND trigger_name = 'create_profile_after_signup';

-- Verify the trigger function
SELECT pg_get_functiondef(oid)
FROM pg_proc
WHERE proname = 'create_profile_for_user';

-- Test the trigger function manually (optional, uncomment if needed)
-- SELECT create_profile_for_user(); 