// Script to set up Supabase schema
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const https = require('https');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

// Manually read .env.local file as a fallback
function getEnvVars() {
  try {
    const envPath = path.join(__dirname, '..', '.env.local');
    const envContent = fs.readFileSync(envPath, 'utf8');
    const envVars = {};
    
    // Parse each line
    envContent.split('\n').forEach(line => {
      // Skip comments and empty lines
      if (line.startsWith('#') || !line.trim()) return;
      
      // Extract key and value
      const match = line.match(/^([^=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim();
        envVars[key] = value;
      }
    });
    
    return envVars;
  } catch (error) {
    console.error('Error reading .env.local file:', error.message);
    return {};
  }
}

// Get environment variables
const envVars = getEnvVars();

// Create Supabase client
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 
                    envVars.SUPABASE_URL || envVars.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 
                          envVars.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase URL or service role key in .env.local');
  console.error('Required variables: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY');
  console.error('Current values:');
  console.error(`SUPABASE_URL: ${process.env.SUPABASE_URL || envVars.SUPABASE_URL || '(not set)'}`);
  console.error(`NEXT_PUBLIC_SUPABASE_URL: ${process.env.NEXT_PUBLIC_SUPABASE_URL || envVars.NEXT_PUBLIC_SUPABASE_URL || '(not set)'}`);
  console.error(`SUPABASE_SERVICE_ROLE_KEY: ${(process.env.SUPABASE_SERVICE_ROLE_KEY || envVars.SUPABASE_SERVICE_ROLE_KEY) ? '(set)' : '(not set)'}`);
  process.exit(1);
}

console.log(`Using Supabase URL: ${supabaseUrl}`);
console.log(`Service Role Key: ${supabaseServiceKey ? '(found)' : '(missing)'}`);

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Function to execute SQL directly via REST API
async function executeSql(sql) {
  return new Promise((resolve, reject) => {
    const apiUrl = new URL(supabaseUrl);
    const options = {
      hostname: apiUrl.hostname,
      path: '/rest/v1/rpc/exec_sql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ data: JSON.parse(data) });
        } else {
          reject(new Error(`HTTP Error: ${res.statusCode} - ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(JSON.stringify({ sql }));
    req.end();
  });
}

async function setupSchema() {
  try {
    console.log('Setting up Supabase schema...');
    
    // Read the schema SQL file
    const schemaPath = path.join(__dirname, '..', 'lib', 'supabase-schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    
    // Split the SQL into individual statements
    const statements = schemaSql.split(';').filter(stmt => stmt.trim().length > 0);
    
    console.log(`Found ${statements.length} SQL statements to execute`);
    
    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      try {
        console.log(`Executing statement ${i+1}/${statements.length}: ${statement.substring(0, 50)}...`);
        
        try {
          await executeSql(statement);
          console.log(`✅ Statement ${i+1} executed successfully`);
        } catch (err) {
          console.error(`Error executing statement: ${err.message}`);
        }
      } catch (err) {
        console.error(`Error executing statement: ${err.message}`);
      }
    }
    
    // Check if the profiles table exists using a direct query
    console.log('Checking if profiles table exists...');
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .limit(1);
      
      if (error) {
        console.error('Error checking if profiles table exists:', error.message);
      } else {
        console.log('✅ Profiles table exists');
      }
    } catch (error) {
      console.error('Error checking if profiles table exists:', error.message);
    }
    
    console.log('Schema setup complete!');
  } catch (error) {
    console.error('Error setting up schema:', error);
  }
}

setupSchema(); 