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

// Define match result interface
interface MatchResult {
  success: boolean;
  roomId?: string;
  matchedUserId?: string;
  error?: string;
}

// Define timeout callback type
type TimeoutCallback = (userId: string) => void;

// Internal timeout management (not using global window)
class TimeoutManager {
  private timeouts = new Map<string, NodeJS.Timeout>();
  private callbacks = new Set<TimeoutCallback>();

  addTimeout(userId: string, timeout: NodeJS.Timeout) {
    // Clear any existing timeout for this user
    this.clearTimeout(userId);
    this.timeouts.set(userId, timeout);
  }

  clearTimeout(userId: string) {
    const existingTimeout = this.timeouts.get(userId);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      this.timeouts.delete(userId);
    }
  }

  addTimeoutCallback(callback: TimeoutCallback) {
    this.callbacks.add(callback);
  }

  removeTimeoutCallback(callback: TimeoutCallback) {
    this.callbacks.delete(callback);
  }

  notifyTimeout(userId: string) {
    this.callbacks.forEach(callback => {
      try {
        callback(userId);
      } catch (error) {
        console.error('Error in timeout callback:', error);
      }
    });
  }

  clearAll() {
    this.timeouts.forEach(timeout => clearTimeout(timeout));
    this.timeouts.clear();
    this.callbacks.clear();
  }
}

// Create singleton timeout manager
const timeoutManager = new TimeoutManager();

/**
 * Adds a user to the matchmaking queue
 * @param user The user to add to the queue
 * @param onTimeout Optional callback for when matchmaking times out
 * @returns A promise that resolves when the user is added to the queue
 */
export async function joinMatchmakingQueue(
  user: User, 
  onTimeout?: TimeoutCallback
): Promise<{ success: boolean; alreadyInQueue?: boolean; error?: any }> {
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

    // Set up timeout using the timeout manager
    const timeoutId = setTimeout(async () => {
      try {
        console.log(`Matchmaking timeout for user ${user.id}`);
        await leaveMatchmakingQueue(user.id);
        
        // Notify through callback system instead of DOM events
        timeoutManager.notifyTimeout(user.id);
        
        // Call specific callback if provided
        if (onTimeout) {
          onTimeout(user.id);
        }
      } catch (error) {
        console.error('Error handling matchmaking timeout:', error);
      }
    }, MATCHMAKING_TIMEOUT);
    
    // Store the timeout using the timeout manager
    timeoutManager.addTimeout(user.id, timeoutId);
    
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
export async function leaveMatchmakingQueue(userId: string): Promise<{ success: boolean; error?: any }> {
  try {
    console.log(`Removing user ${userId} from matchmaking queue`);
    
    // Clear timeout using the timeout manager
    timeoutManager.clearTimeout(userId);
    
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
 * Finds a match for the current user with fallback mechanisms
 * @param userId The ID of the user looking for a match
 * @returns A promise that resolves with the match data or null if no match is found
 */
export async function findMatch(userId: string): Promise<MatchResult | null> {
  try {
    console.log(`Finding match for user ${userId}`);
    
    // First try the server-side RPC function
    try {
      const { data: matchResult, error: matchError } = await supabase
        .rpc('find_match_for_user', { user_id_param: userId });
      
      if (!matchError && matchResult?.success) {
        console.log(`Found match via RPC: Room ID ${matchResult.room_id}`);
        return {
          success: true,
          roomId: matchResult.room_id,
          matchedUserId: matchResult.matched_user_id,
        };
      }
      
      if (matchError) {
        console.warn('RPC function failed, trying fallback method:', matchError);
      } else if (matchResult?.reason === 'no_match_found') {
        console.log('No match found via RPC');
        return null;
      }
    } catch (rpcError) {
      console.warn('RPC call failed, trying fallback method:', rpcError);
    }
    
    // Fallback: Direct database matching
    return await findMatchFallback(userId);
    
  } catch (error) {
    console.error('Error finding match:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Fallback matching mechanism using direct database queries
 * @param userId The ID of the user looking for a match
 * @returns A promise that resolves with the match data or null if no match is found
 */
async function findMatchFallback(userId: string): Promise<MatchResult | null> {
  try {
    console.log(`Using fallback matching for user ${userId}`);
    
    // Find another user in the queue (excluding current user)
    const { data: queueEntries, error: queueError } = await supabase
      .from('match_queue')
      .select('user_id, joined_at')
      .neq('user_id', userId)
      .order('joined_at', { ascending: true })
      .limit(1);
    
    if (queueError) {
      console.error('Error querying match queue:', queueError);
      return { success: false, error: queueError.message };
    }
    
    if (!queueEntries || queueEntries.length === 0) {
      console.log('No other users in queue for fallback matching');
      return null;
    }
    
    const matchedUser = queueEntries[0];
    const roomId = generateRoomId();
    
    // Create room in database (using your schema with created_by)
    const { error: roomError } = await supabase
      .from('rooms')
      .insert({
        id: roomId,
        created_by: userId,
        participants: [userId, matchedUser.user_id],
        status: 'active',
        is_active: true,
        created_at: new Date().toISOString(),
      });
    
    if (roomError) {
      console.error('Error creating room in fallback:', roomError);
      return { success: false, error: roomError.message };
    }
    
    // Remove both users from the queue
    const { error: removeError } = await supabase
      .from('match_queue')
      .delete()
      .in('user_id', [userId, matchedUser.user_id]);
    
    if (removeError) {
      console.warn('Warning: Error removing users from queue after match:', removeError);
      // Don't fail the entire operation for this
    }
    
    // Clear timeouts for both users
    timeoutManager.clearTimeout(userId);
    timeoutManager.clearTimeout(matchedUser.user_id);
    
    console.log(`Fallback match created: Room ${roomId} for users ${userId} and ${matchedUser.user_id}`);
    return {
      success: true,
      roomId,
      matchedUserId: matchedUser.user_id,
    };
    
  } catch (error) {
    console.error('Error in fallback matching:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Validates that users are available for room creation with enhanced checks
 * @param hostUserId The host user's ID
 * @param guestUserId The guest user's ID  
 * @returns Promise with validation result
 */
async function validateUsersForRoom(hostUserId: string, guestUserId: string): Promise<{
  success: boolean;
  error?: string;
  hostProfile?: any;
  guestProfile?: any;
}> {
  try {
    // 1. Use the enhanced availability check function
    const [hostCheck, guestCheck] = await Promise.allSettled([
      supabase.rpc('check_user_availability', { p_user_id: hostUserId }),
      supabase.rpc('check_user_availability', { p_user_id: guestUserId })
    ]);

    // Process host availability
    if (hostCheck.status === 'rejected') {
      return { success: false, error: `Error checking host availability: ${hostCheck.reason}` };
    }
    
    const hostResult = hostCheck.value.data;
    if (!hostResult?.success) {
      return { success: false, error: hostResult?.error || 'Host availability check failed' };
    }
    
    if (!hostResult.available) {
      if (hostResult.in_active_room) {
        return { success: false, error: `Host user is already in room ${hostResult.active_room_id}` };
      }
      return { success: false, error: 'Host user is not available' };
    }

    // Process guest availability
    if (guestCheck.status === 'rejected') {
      return { success: false, error: `Error checking guest availability: ${guestCheck.reason}` };
    }
    
    const guestResult = guestCheck.value.data;
    if (!guestResult?.success) {
      return { success: false, error: guestResult?.error || 'Guest availability check failed' };
    }
    
    if (!guestResult.available) {
      if (guestResult.in_active_room) {
        return { success: false, error: `Guest user is already in room ${guestResult.active_room_id}` };
      }
      return { success: false, error: 'Guest user is not available' };
    }

    // 2. Get user profiles if available
    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, display_name')
      .in('id', [hostUserId, guestUserId]);
    
    if (profileError) {
      console.warn('Warning: Error fetching profiles:', profileError);
      // Continue without profile data
    }
    
    const hostProfile = profiles?.find(p => p.id === hostUserId);
    const guestProfile = profiles?.find(p => p.id === guestUserId);
    
    return { 
      success: true, 
      hostProfile, 
      guestProfile,
    };
    
  } catch (error) {
    return { 
      success: false, 
      error: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Creates a new room for two users with comprehensive validation and error handling
 * @param hostUserId The host user's ID
 * @param guestUserId The guest user's ID
 * @param options Optional room configuration
 * @returns The created room ID
 */
export async function createRoom(
  hostUserId: string, 
  guestUserId: string,
  options: {
    questionId?: string;
    language?: string;
    skipValidation?: boolean;
  } = {}
): Promise<string> {
  try {
    console.log(`Creating room for host ${hostUserId} and guest ${guestUserId}`);
    
    // 1. Validate input parameters
    if (!hostUserId || !guestUserId) {
      throw new Error('Both host and guest user IDs are required');
    }
    
    if (hostUserId === guestUserId) {
      throw new Error('Host and guest cannot be the same user');
    }
    
    // 2. Validate users are available (unless skipped)
    if (!options.skipValidation) {
      const validation = await validateUsersForRoom(hostUserId, guestUserId);
      if (!validation.success) {
        throw new Error(validation.error || 'User validation failed');
      }
      console.log('User validation passed');
    }
    
    // 3. Generate a unique room ID and attempt room creation
    let roomId: string;
    let creationSuccess = false;
    let attempts = 0;
    const maxAttempts = 5;
    
    while (!creationSuccess && attempts < maxAttempts) {
      roomId = generateRoomId();
      attempts++;
      
      try {
        // Use the enhanced room creation function
        const { data: createResult, error: createError } = await supabase
          .rpc('create_room_enhanced', {
            p_room_id: roomId,
            p_host_user_id: hostUserId,
            p_guest_user_id: guestUserId,
            p_question_id: options.questionId || null,
            p_language: options.language || 'javascript'
          });
        
        if (createError) {
          console.error(`Room creation attempt ${attempts} failed:`, createError);
          if (createError.message?.includes('already exists') && attempts < maxAttempts) {
            console.log(`Room ID ${roomId} already exists, trying again...`);
            continue; // Try again with a new room ID
          }
          throw new Error(`Database error: ${createError.message}`);
        }
        
        if (!createResult?.success) {
          const errorMessage = createResult?.error || 'Unknown room creation error';
          if (errorMessage.includes('already exists') && attempts < maxAttempts) {
            console.log(`Room ID ${roomId} already exists, trying again...`);
            continue; // Try again with a new room ID
          }
          throw new Error(errorMessage);
        }
        
        // Success!
        creationSuccess = true;
        console.log(`Room ${roomId} created successfully on attempt ${attempts}`);
        
      } catch (error) {
        if (attempts >= maxAttempts) {
          throw error;
        }
        console.warn(`Room creation attempt ${attempts} failed, retrying:`, error);
      }
    }
    
    if (!creationSuccess) {
      throw new Error('Failed to create room after multiple attempts');
    }
    
    // 4. Clean up both users from matchmaking queue (best effort)
    try {
      const cleanupResults = await Promise.allSettled([
        leaveMatchmakingQueue(hostUserId),
        leaveMatchmakingQueue(guestUserId)
      ]);
      
      cleanupResults.forEach((result, index) => {
        if (result.status === 'rejected') {
          const userId = index === 0 ? hostUserId : guestUserId;
          console.warn(`Warning: Error removing user ${userId} from queue:`, result.reason);
        }
      });
    } catch (queueError) {
      console.warn('Warning: Error cleaning up matchmaking queue:', queueError);
      // Don't fail the room creation for this
    }
    
    console.log(`Room ${roomId!} created successfully for users ${hostUserId} and ${guestUserId}`);
    return roomId!;
    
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

/**
 * Adds a callback to be notified when matchmaking times out
 * @param callback Function to call when a user's matchmaking times out
 */
export function addTimeoutCallback(callback: TimeoutCallback) {
  timeoutManager.addTimeoutCallback(callback);
}

/**
 * Removes a timeout callback
 * @param callback Function to remove from timeout notifications
 */
export function removeTimeoutCallback(callback: TimeoutCallback) {
  timeoutManager.removeTimeoutCallback(callback);
}

/**
 * Cleans up all timeouts and callbacks (useful for component unmounting)
 */
export function cleanupMatchmaking() {
  timeoutManager.clearAll();
}

// Remove the global window interface declaration as we no longer use it
// The timeout management is now handled internally