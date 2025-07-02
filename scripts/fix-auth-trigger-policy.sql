-- Fix for "Database error saving new user" with Magic Link authentication
-- Run this script in the Supabase SQL Editor

-- 1. Create a policy specifically for the service role to insert profiles
DROP POLICY IF EXISTS "Allow trigger to insert profile" ON profiles;
CREATE POLICY "Allow trigger to insert profile" 
  ON profiles FOR INSERT 
  TO service_role
  WITH CHECK (true);  -- Allow service_role to insert any profile

-- 2. Check the trigger function to ensure it's correct
DROP FUNCTION IF EXISTS create_profile_for_user CASCADE;
CREATE OR REPLACE FUNCTION create_profile_for_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;  -- Add SECURITY DEFINER

-- 3. Recreate the trigger with proper permissions
DROP TRIGGER IF EXISTS create_profile_after_signup ON auth.users;
CREATE TRIGGER create_profile_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION create_profile_for_user();

-- 4. Verify RLS is enabled on profiles
SELECT tablename, rowsecurity FROM pg_tables 
WHERE schemaname = 'public' AND tablename = 'profiles';

-- 5. Verify policies for profiles table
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

-- 6. Check if trigger exists and is properly registered
SELECT 
  trigger_name,
  event_manipulation,
  action_statement,
  action_orientation,
  action_timing
FROM information_schema.triggers
WHERE event_object_table = 'users'
  AND event_object_schema = 'auth'
  AND trigger_name = 'create_profile_after_signup';

-- 7. Check for any existing users without profiles
-- (This can help identify if there are orphaned users from failed sign-ups)
SELECT 
  auth.id, 
  auth.email, 
  prof.id IS NOT NULL AS has_profile
FROM auth.users auth
LEFT JOIN public.profiles prof ON auth.id = prof.id
WHERE prof.id IS NULL; 