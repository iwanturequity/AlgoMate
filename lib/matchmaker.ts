import { supabase } from './supabaseClient';
import { generateRoomId } from '@/utils/generateRoomId';
import { User } from '@supabase/supabase-js';

// Timeout for matchmaking in milliseconds (30 seconds)
const MATCHMAKING_TIMEOUT = 30000;

// Define the match queue entry type for local use
interface QueueEntry {
  user_id: string;
  joined_at: string;
}

/**
 * Adds a user to the matchmaking queue
 * @param user The user to add to the queue
 * @returns A promise that resolves when the user is added to the queue
 */
export async function joinMatchmakingQueue(user: User) {
  try {
    console.log(`Adding user ${user.id} to matchmaking queue`);
    
    // First check if user is already in queue
    const { data: existingEntries } = await supabase
      .from('match_queue')
      .select('*')
      .eq('user_id', user.id);
      
    if (existingEntries && existingEntries.length > 0) {
      // User is already in queue
      console.log(`User ${user.id} is already in the queue`);
      return { success: true, alreadyInQueue: true };
    }
    
    // Add user to match_queue table
    const { error } = await supabase
      .from('match_queue')
      .insert({
        user_id: user.id,
        joined_at: new Date().toISOString(),
      });
    
    if (error) {
      console.error('Error joining matchmaking queue:', error);
      throw error;
    }

    // Set a timeout to remove the user from the queue if they're not matched
    const timeoutId = setTimeout(async () => {
      try {
        console.log(`Matchmaking timeout for user ${user.id}`);
        await leaveMatchmakingQueue(user.id);
        
        // Dispatch a custom event to notify the UI
        if (typeof document !== 'undefined') {
          const event = new CustomEvent('matchmaking-timeout', {
            detail: { userId: user.id }
          });
          document.dispatchEvent(event);
        }
      } catch (error) {
        console.error('Error handling matchmaking timeout:', error);
      }
    }, MATCHMAKING_TIMEOUT);
    
    // Store the timeout ID in a global map to clear it if needed
    if (typeof window !== 'undefined') {
      window.matchmakingTimeouts = window.matchmakingTimeouts || new Map();
      window.matchmakingTimeouts.set(user.id, timeoutId);
    }
    
    return { success: true };
  } catch (error) {
    console.error('Error joining matchmaking queue:', error);
    return { success: false, error };
  }
}

/**
 * Removes a user from the matchmaking queue
 * @param userId The ID of the user to remove from the queue
 * @returns A promise that resolves when the user is removed from the queue
 */
export async function leaveMatchmakingQueue(userId: string) {
  try {
    console.log(`Removing user ${userId} from matchmaking queue`);
    
    // Clear any existing timeout
    if (typeof window !== 'undefined' && window.matchmakingTimeouts?.has(userId)) {
      clearTimeout(window.matchmakingTimeouts.get(userId));
      window.matchmakingTimeouts.delete(userId);
    }
    
    // Remove user from match_queue table
    const { error } = await supabase
      .from('match_queue')
      .delete()
      .eq('user_id', userId);
    
    if (error) {
      console.error('Error leaving matchmaking queue:', error);
      throw error;
    }
    
    return { success: true };
  } catch (error) {
    console.error('Error leaving matchmaking queue:', error);
    return { success: false, error };
  }
}

/**
 * Finds a match for the current user
 * @param userId The ID of the user looking for a match
 * @returns A promise that resolves with the match data or null if no match is found
 */
export async function findMatch(userId: string) {
  try {
    console.log(`Finding match for user ${userId}`);
    
    // Try to use the server-side function first (more reliable)
    const { data: serverMatchResult, error: serverMatchError } = await supabase
      .rpc('find_match_for_user', { user_id_param: userId });
    
    if (!serverMatchError && serverMatchResult && serverMatchResult.success) {
      console.log(`Found match using server function: Room ID ${serverMatchResult.room_id}`);
      return {
        roomId: serverMatchResult.room_id,
        matchedUserId: serverMatchResult.matched_user_id,
      };
    }
    
    if (serverMatchError) {
      console.warn('Server-side matching failed, falling back to client-side logic:', serverMatchError);
    } else if (serverMatchResult && !serverMatchResult.success) {
      console.log('Server match unsuccessful:', serverMatchResult.reason);
      if (serverMatchResult.reason !== 'no_match_found') {
        console.warn('Server match failed with reason:', serverMatchResult.reason, serverMatchResult.message);
      }
    }
    
    // Fall back to the client-side implementation
    console.log('Using fallback client-side matchmaking');
    
    // Get all users in the queue except the current user
    const { data: queueData, error: queueError } = await supabase
      .from('match_queue')
      .select('*')
      .neq('user_id', userId)
      .order('joined_at', { ascending: true })
      .limit(1);
    
    if (queueError) {
      console.error('Error finding match:', queueError);
      throw queueError;
    }
    
    // If there's no one else in the queue, return null
    if (!queueData || queueData.length === 0) {
      console.log('No match found');
      return null;
    }
    
    // Get the matched user
    const matchedUser = queueData[0];
    console.log(`Found match: ${matchedUser.user_id}`);
    
    // Generate a room ID
    const roomId = generateRoomId();
    
    // Create a new room
    const { error: roomError } = await supabase
      .from('rooms')
      .insert({
        id: roomId,
        host_user_id: userId,
        created_at: new Date().toISOString(),
        participants: [userId, matchedUser.user_id],
        is_active: true,
      });
    
    if (roomError) {
      console.error('Error creating room:', roomError);
      throw roomError;
    }
    
    // Remove both users from the queue
    await Promise.all([
      leaveMatchmakingQueue(userId),
      leaveMatchmakingQueue(matchedUser.user_id),
    ]);
    
    return {
      roomId,
      matchedUserId: matchedUser.user_id,
    };
  } catch (error) {
    console.error('Error finding match:', error);
    return null;
  }
}

/**
 * Creates a new room for two users
 * @param hostUserId The host user's ID
 * @param guestUserId The guest user's ID
 * @returns The created room ID
 */
export async function createRoom(hostUserId: string, guestUserId: string): Promise<string> {
  try {
    const roomId = generateRoomId();
    
    // Create a new room in the rooms table
    const { error } = await supabase
      .from('rooms')
      .insert([
        {
          id: roomId,
          host_user_id: hostUserId,
          created_at: new Date().toISOString(),
          participants: [hostUserId, guestUserId],
          is_active: true,
        }
      ]);
    
    if (error) throw error;
    
    return roomId;
  } catch (error) {
    console.error('Error creating room:', error);
    throw error;
  }
}

/**
 * Fetches a random question from the database
 * @returns A random question
 */
export async function getRandomQuestion() {
  try {
    console.log('Starting getRandomQuestion function');
    
    // First try to get all questions
    const { data: allQuestions, error: countError } = await supabase
      .from('questions')
      .select('*');
      
    if (countError) {
      console.error('Error fetching questions:', countError);
      throw countError;
    }
    
    if (!allQuestions || allQuestions.length === 0) {
      console.error('No questions found in database');
      throw new Error('No questions found');
    }
    
    console.log(`Found ${allQuestions.length} questions in the database`);
    
    // Filter out questions without required fields
    const validQuestions = allQuestions.filter(q => 
      q && q.title && q.description && 
      typeof q.title === 'string' && 
      typeof q.description === 'string'
    );
    
    if (validQuestions.length === 0) {
      console.error('No valid questions found with required fields');
      throw new Error('No valid questions found');
    }
    
    console.log(`Found ${validQuestions.length} valid questions with all required fields`);
    
    // Select a random question from the valid ones
    const randomIndex = Math.floor(Math.random() * validQuestions.length);
    const selectedQuestion = validQuestions[randomIndex];
    
    // Log success for debugging
    console.log(`Successfully selected random question: ${selectedQuestion.title}`);
    console.log('Question data:', JSON.stringify(selectedQuestion).substring(0, 200) + '...');
    
    return selectedQuestion;
  } catch (error) {
    console.error('Error in getRandomQuestion:', error);
    throw error;
  }
}

// Define the window interface with matchmakingTimeouts
declare global {
  interface Window {
    matchmakingTimeouts?: Map<string, NodeJS.Timeout>;
  }
} 