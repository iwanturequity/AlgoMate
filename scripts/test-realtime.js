/**
 * Test script for real-time collaboration features
 * 
 * This script tests the following:
 * 1. User presence (awareness)
 * 2. Matchmaking with timeout
 * 3. Reconnection logic
 * 
 * Run with: node scripts/test-realtime.js
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// Test users (you should create these users in your Supabase Auth)
const TEST_USER_1 = { email: 'test1@example.com', password: 'password123' };
const TEST_USER_2 = { email: 'test2@example.com', password: 'password123' };

// Test room ID
const TEST_ROOM_ID = 'test-room-' + Math.random().toString(36).substring(2, 9);

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testMatchmaking() {
  console.log('\n=== Testing Matchmaking ===');
  
  // Sign in as test user 1
  const { data: user1, error: error1 } = await supabase.auth.signInWithPassword(TEST_USER_1);
  if (error1) {
    console.error('Error signing in as test user 1:', error1.message);
    return;
  }
  console.log('Signed in as test user 1:', user1.user.email);
  
  // Join matchmaking queue
  const { error: queueError } = await supabase
    .from('match_queue')
    .insert({
      user_id: user1.user.id,
      joined_at: new Date().toISOString(),
    });
  
  if (queueError) {
    console.error('Error joining matchmaking queue:', queueError.message);
    return;
  }
  console.log('Test user 1 joined matchmaking queue');
  
  // Wait 2 seconds
  await sleep(2000);
  
  // Sign in as test user 2
  const { data: user2, error: error2 } = await supabase.auth.signInWithPassword(TEST_USER_2);
  if (error2) {
    console.error('Error signing in as test user 2:', error2.message);
    return;
  }
  console.log('Signed in as test user 2:', user2.user.email);
  
  // Check if user 1 is still in queue
  const { data: queueData } = await supabase
    .from('match_queue')
    .select('*')
    .eq('user_id', user1.user.id);
  
  if (queueData && queueData.length > 0) {
    console.log('Test user 1 is still in queue');
    
    // Create a room with both users
    const { error: roomError } = await supabase
      .from('rooms')
      .insert({
        id: TEST_ROOM_ID,
        created_by: user1.user.id,
        participants: [user1.user.id, user2.user.id],
      });
    
    if (roomError) {
      console.error('Error creating room:', roomError.message);
      return;
    }
    console.log('Created test room:', TEST_ROOM_ID);
    
    // Remove user 1 from queue
    await supabase
      .from('match_queue')
      .delete()
      .eq('user_id', user1.user.id);
    
    console.log('Test user 1 removed from queue');
  } else {
    console.log('Test user 1 is no longer in queue (timeout worked)');
  }
}

async function testUserPresence() {
  console.log('\n=== Testing User Presence ===');
  
  // Sign in as test user 1
  const { data: user1, error: error1 } = await supabase.auth.signInWithPassword(TEST_USER_1);
  if (error1) {
    console.error('Error signing in as test user 1:', error1.message);
    return;
  }
  
  // Create a presence channel
  const channel = supabase.channel(`room-${TEST_ROOM_ID}-presence`, {
    config: {
      presence: {
        key: TEST_ROOM_ID,
      },
    },
  });
  
  // Set up presence handlers
  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      console.log('Presence state:', state);
    })
    .on('presence', { event: 'join' }, ({ key, newPresences }) => {
      console.log('User joined:', newPresences);
    })
    .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
      console.log('User left:', leftPresences);
    });
  
  // Subscribe to the channel
  await channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      console.log('Subscribed to presence channel');
      
      // Track user presence
      await channel.track({
        user_id: user1.user.id,
        email: user1.user.email,
        online_at: new Date().toISOString(),
      });
      
      console.log('Tracking presence for test user 1');
    }
  });
  
  // Wait 2 seconds
  await sleep(2000);
  
  // Sign in as test user 2
  const { data: user2, error: error2 } = await supabase.auth.signInWithPassword(TEST_USER_2);
  if (error2) {
    console.error('Error signing in as test user 2:', error2.message);
    return;
  }
  
  // Create another presence channel
  const channel2 = supabase.channel(`room-${TEST_ROOM_ID}-presence`, {
    config: {
      presence: {
        key: TEST_ROOM_ID,
      },
    },
  });
  
  // Set up presence handlers
  channel2
    .on('presence', { event: 'sync' }, () => {
      const state = channel2.presenceState();
      console.log('Presence state (user 2):', state);
    })
    .on('presence', { event: 'join' }, ({ key, newPresences }) => {
      console.log('User joined (user 2):', newPresences);
    })
    .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
      console.log('User left (user 2):', leftPresences);
    });
  
  // Subscribe to the channel
  await channel2.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      console.log('Subscribed to presence channel (user 2)');
      
      // Track user presence
      await channel2.track({
        user_id: user2.user.id,
        email: user2.user.email,
        online_at: new Date().toISOString(),
      });
      
      console.log('Tracking presence for test user 2');
    }
  });
  
  // Wait 5 seconds
  await sleep(5000);
  
  // Unsubscribe from channels
  await channel.unsubscribe();
  await channel2.unsubscribe();
  
  console.log('Unsubscribed from presence channels');
}

async function testReconnection() {
  console.log('\n=== Testing Reconnection ===');
  
  // Sign in as test user 1
  const { data: user1, error: error1 } = await supabase.auth.signInWithPassword(TEST_USER_1);
  if (error1) {
    console.error('Error signing in as test user 1:', error1.message);
    return;
  }
  
  // Create a channel
  const channel = supabase.channel(`room-${TEST_ROOM_ID}`, {
    config: {
      broadcast: { self: false },
    },
  });
  
  // Set up channel handlers
  channel
    .on('system', { event: 'disconnect' }, () => {
      console.log('Disconnected from channel');
    })
    .on('system', { event: 'connected' }, () => {
      console.log('Connected to channel');
    });
  
  // Subscribe to the channel
  await channel.subscribe((status) => {
    console.log('Channel status:', status);
  });
  
  // Wait 2 seconds
  await sleep(2000);
  
  // Simulate disconnection
  console.log('Simulating disconnection...');
  await channel.unsubscribe();
  
  // Wait 2 seconds
  await sleep(2000);
  
  // Reconnect
  console.log('Reconnecting...');
  await channel.subscribe((status) => {
    console.log('Channel status after reconnect:', status);
  });
  
  // Wait 2 seconds
  await sleep(2000);
  
  // Clean up
  await channel.unsubscribe();
  console.log('Test complete');
}

async function cleanup() {
  console.log('\n=== Cleaning Up ===');
  
  // Delete test room
  const { error: roomError } = await supabase
    .from('rooms')
    .delete()
    .eq('id', TEST_ROOM_ID);
  
  if (roomError) {
    console.error('Error deleting test room:', roomError.message);
  } else {
    console.log('Deleted test room');
  }
  
  // Get user data to use their IDs
  const { data: user1Data } = await supabase.auth.signInWithPassword(TEST_USER_1);
  const { data: user2Data } = await supabase.auth.signInWithPassword(TEST_USER_2);
  
  // Remove test users from match queue if they exist
  if (user1Data?.user?.id || user2Data?.user?.id) {
    const userIds = [];
    if (user1Data?.user?.id) userIds.push(user1Data.user.id);
    if (user2Data?.user?.id) userIds.push(user2Data.user.id);
    
    const { error: queueError } = await supabase
      .from('match_queue')
      .delete()
      .in('user_id', userIds);
    
    if (queueError) {
      console.error('Error cleaning up match queue:', queueError.message);
    } else {
      console.log('Cleaned up match queue');
    }
  }
  
  // Sign out
  await supabase.auth.signOut();
  console.log('Signed out');
}

async function runTests() {
  try {
    console.log('Starting real-time collaboration tests...');
    
    await testMatchmaking();
    await testUserPresence();
    await testReconnection();
    await cleanup();
    
    console.log('\nAll tests completed!');
  } catch (error) {
    console.error('Error running tests:', error);
  }
}

runTests(); 