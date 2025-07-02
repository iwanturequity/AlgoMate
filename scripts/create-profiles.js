// Script to create profiles table and trigger
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

// Get environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('Environment variables loaded:');
console.log(`NEXT_PUBLIC_SUPABASE_URL: ${supabaseUrl || '(not set)'}`);
console.log(`SUPABASE_SERVICE_ROLE_KEY: ${supabaseServiceKey ? '(set, length: ' + supabaseServiceKey.length + ')' : '(not set)'}`);

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase URL or service role key in .env.local');
  process.exit(1);
}

console.log(`Using Supabase URL: ${supabaseUrl}`);
console.log(`Service Role Key: ${supabaseServiceKey ? '(found)' : '(missing)'}`);

const supabase = createClient(supabaseUrl, supabaseServiceKey);
console.log('Supabase client created');

async function createProfilesTable() {
  try {
    console.log('Creating profiles table...');
    
    // SQL for creating profiles table
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS profiles (
        id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
        email VARCHAR,
        display_name VARCHAR,
        avatar_url VARCHAR,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `;
    
    // SQL for creating trigger function
    const createFunctionSQL = `
      CREATE OR REPLACE FUNCTION create_profile_for_user()
      RETURNS TRIGGER AS $$
      BEGIN
        INSERT INTO public.profiles (id, email)
        VALUES (NEW.id, NEW.email);
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `;
    
    // SQL for creating trigger
    const createTriggerSQL = `
      DROP TRIGGER IF EXISTS create_profile_after_signup ON auth.users;
      CREATE TRIGGER create_profile_after_signup
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION create_profile_for_user();
    `;
    
    // SQL for RLS policies
    const createRLSSQL = `
      ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
      
      DROP POLICY IF EXISTS "Users can view any profile" ON profiles;
      CREATE POLICY "Users can view any profile"
        ON profiles FOR SELECT
        USING (true);
      
      DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
      CREATE POLICY "Users can update their own profile"
        ON profiles FOR UPDATE
        USING (auth.uid() = id);
        
      DROP POLICY IF EXISTS "Authenticated users can insert their profile" ON profiles;
      CREATE POLICY "Authenticated users can insert their profile"
        ON profiles FOR INSERT
        WITH CHECK (auth.uid() = id);
    `;
    
    // Execute SQL statements directly
    console.log('Executing: Create profiles table');
    try {
      const { error: tableError } = await supabase.rpc('exec_sql', { sql: createTableSQL });
      if (tableError) {
        console.error('Error creating table:', tableError.message);
      } else {
        console.log('✅ Table created successfully');
      }
    } catch (err) {
      console.error('Error creating table:', err.message);
      console.log('Trying alternative method...');
      
      // Try direct query
      try {
        await supabase.from('profiles').select('*').limit(0);
        console.log('Profiles table already exists');
      } catch (error) {
        console.error('Could not verify profiles table:', error.message);
      }
    }
    
    // Create function
    console.log('Executing: Create trigger function');
    try {
      const { error: functionError } = await supabase.rpc('exec_sql', { sql: createFunctionSQL });
      if (functionError) {
        console.error('Error creating function:', functionError.message);
      } else {
        console.log('✅ Function created successfully');
      }
    } catch (err) {
      console.error('Error creating function:', err.message);
    }
    
    // Create trigger
    console.log('Executing: Create trigger');
    try {
      const { error: triggerError } = await supabase.rpc('exec_sql', { sql: createTriggerSQL });
      if (triggerError) {
        console.error('Error creating trigger:', triggerError.message);
      } else {
        console.log('✅ Trigger created successfully');
      }
    } catch (err) {
      console.error('Error creating trigger:', err.message);
    }
    
    // Create RLS policies
    console.log('Executing: Create RLS policies');
    try {
      const { error: rlsError } = await supabase.rpc('exec_sql', { sql: createRLSSQL });
      if (rlsError) {
        console.error('Error creating RLS policies:', rlsError.message);
      } else {
        console.log('✅ RLS policies created successfully');
      }
    } catch (err) {
      console.error('Error creating RLS policies:', err.message);
    }
    
    // Check if profiles table exists
    console.log('Checking if profiles table exists...');
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .limit(1);
      
      if (error) {
        console.error('Error checking if profiles table exists:', error.message);
      } else {
        console.log('✅ Profiles table exists and is accessible');
        console.log(`Found ${data.length} profiles`);
      }
    } catch (error) {
      console.error('Error checking if profiles table exists:', error.message);
    }
    
    console.log('Setup complete!');
  } catch (error) {
    console.error('Error setting up profiles table:', error);
  }
}

createProfilesTable().catch(err => {
  console.error('Unhandled error:', err);
}); 