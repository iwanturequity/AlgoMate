'use client';

import { Suspense, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams, useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import { CodeExecutionResult, Question, Room, LanguageString, User, Profile } from '@/types/index';
import { ArrowLeft, MessageCircle, Play, Clock, Check, X, ChevronDown, ChevronUp, Maximize2, Minimize2, RefreshCw, Loader2, Video, VideoOff } from 'lucide-react';
import Link from 'next/link';
import { getRandomQuestion } from '@/lib/matchmaker';
import { executeCode } from '@/lib/piston';
// import CodeEditor from '@/components/CodeEditor';
import ChatBox from '@/components/ChatBox';
import QuestionPanel from '@/components/QuestionPanel';
import CodeTerminal from '@/components/CodeTerminal';
import VideoCall from '@/components/VideoCall';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { Room as SupabaseRoom, Profile as SupabaseProfile } from '@/types/supabase';

// Import components dynamically to avoid SSR issues with browser-only components
const RunCodeButton = dynamic(() => import('@/components/RunCodeButton'), { ssr: false });

// Define Language type as string - using LanguageString from types
type Language = LanguageString;

// Mock question for fallback
const mockQuestion: Question = {
  id: 'mock-1',
  title: 'Two Sum',
  difficulty: 'easy',
  description: `Given an array of integers nums and an integer target, return indices of the two numbers in nums such that they add up to target.

You may assume that each input would have exactly one solution, and you may not use the same element twice.

Example 1:
Input: nums = [2,7,11,15], target = 9
Output: [0,1]
Explanation: Because nums[0] + nums[1] == 9, we return [0, 1].

Example 2:
Input: nums = [3,2,4], target = 6
Output: [1,2]

Example 3:
Input: nums = [3,3], target = 6
Output: [0,1]

Constraints:
- 2 <= nums.length <= 104
- -109 <= nums[i] <= 109
- -109 <= target <= 109
- Only one valid answer exists`,
  category: 'Array',
  created_at: new Date().toISOString(),
  starter_code: {
    cpp: `vector<int> twoSum(vector<int>& nums, int target) {
    // Your code here
    return {};
}

int main() {
    // Test cases
    vector<int> nums1 = {2, 7, 11, 15};
    vector<int> nums2 = {3, 2, 4};
    vector<int> nums3 = {3, 3};
    
    auto result1 = twoSum(nums1, 9);  // Expected: [0, 1]
    auto result2 = twoSum(nums2, 6);  // Expected: [1, 2]
    auto result3 = twoSum(nums3, 6);  // Expected: [0, 1]
    
    return 0;
}`
  }
};

// Language options
const languageOptions = [
  { label: 'JavaScript', value: 'javascript' },
  { label: 'Python', value: 'python' },
  { label: 'C++', value: 'cpp' },
  { label: 'Java', value: 'java' },
  { label: 'TypeScript', value: 'typescript' },
];

// Add type for id parameter
const generateRoomId = (id: string): string => {
  return `algomate-room-${id}`;
};

interface RoomData extends Room {
  profiles?: Profile;
}

export default function RoomPage({ params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const searchParams = useSearchParams();
  const questionId = searchParams.get('questionId');
  
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [question, setQuestion] = useState<Question | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>('javascript');
  const [currentCode, setCurrentCode] = useState('');
  const [starterCode, setStarterCode] = useState('');
  const [consoleOutput, setConsoleOutput] = useState<CodeExecutionResult | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [showChatPanel, setShowChatPanel] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [consoleHeight, setConsoleHeight] = useState(200); // Default console height
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartY = useRef(0);
  const startConsoleHeight = useRef(0);
  const [timer, setTimer] = useState(45 * 60); // 45 minutes in seconds
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [participants, setParticipants] = useState<string[]>([]);
  const [reconnecting, setReconnecting] = useState(false);
  const [showVideoCall, setShowVideoCall] = useState(false);
  
  // Refs to prevent re-rendering loops
  const hasSetupCompleted = useRef(false);
  const hasSetFallbackQuestion = useRef(false);

  // Store stable references to props that shouldn't change identity
  const stableRoomIdRef = useRef(roomId);
  
  useEffect(() => {
    stableRoomIdRef.current = roomId;
  }, [roomId]);

  // Add debugging for user state
  useEffect(() => {
    console.log("Auth state:", { user, authLoading });
    if (user) {
      console.log("User is authenticated:", user.id);
    } else if (!authLoading) {
      console.log("No user found after auth loading completed");
    }
  }, [user, authLoading]);

  // Start timer when component mounts
  useEffect(() => {
    const timerInterval = setInterval(() => {
      setTimer(prev => prev - 1);
    }, 1000);
    
    return () => clearInterval(timerInterval);
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    resizeStartY.current = e.clientY;
    startConsoleHeight.current = consoleHeight;
    
    // Add event listeners for resize
    document.addEventListener('mousemove', handleResizeMove);
    document.addEventListener('mouseup', handleResizeEnd);
  };
  
  const handleResizeMove = (e: MouseEvent) => {
    if (!isResizing) return;
    
    const editorContainer = document.querySelector('.CodeMirror') as HTMLElement;
    if (!editorContainer) return;
    
    // Calculate new height based on mouse position
    const delta = e.clientY - resizeStartY.current;
    // Invert delta because we're resizing the bottom terminal (up means smaller terminal)
    const newHeight = Math.max(100, Math.min(500, startConsoleHeight.current - delta));
    setConsoleHeight(newHeight);
  };
  
  const handleResizeEnd = () => {
    setIsResizing(false);
    
    // Remove event listeners
    document.removeEventListener('mousemove', handleResizeMove);
    document.removeEventListener('mouseup', handleResizeEnd);
  };
  
  // Cleanup event listeners when component unmounts
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleResizeMove);
      document.removeEventListener('mouseup', handleResizeEnd);
    };
  }, []);

  const handleRunCode = (result: CodeExecutionResult) => {
    console.log('Code execution result:', result);
    
    // Format the result if needed
    const formattedResult: CodeExecutionResult = {
      stdout: result.stdout || '',
      stderr: result.stderr || '',
      output: result.output || result.stdout || result.stderr || 'No output',
      code: result.code,
      signal: result.signal
    };
    
    // Update the console output
    setConsoleOutput(formattedResult);
    setIsRunning(false);
  };
  
  // Memoize the handleCodeChange function to prevent re-renders
  const handleCodeChange = useCallback((code: string) => {
    setCurrentCode(code);
  }, []);

  // Memoize the code editor props to prevent re-renders
  const codeEditorProps = useMemo(() => ({
    roomId: stableRoomIdRef.current,
    language: selectedLanguage,
    code: currentCode,
    starterCode,
    currentUser: user as User,
    onChange: handleCodeChange,
    executionResult: consoleOutput
  }), [selectedLanguage, currentCode, starterCode, user, handleCodeChange, consoleOutput]);

  const runCode = async () => {
    setIsRunning(true);
    setConsoleOutput(undefined);
    
    try {
      console.log(`Running code in ${selectedLanguage} language`);
      
      // Call the API route that uses the Piston API
      const response = await fetch('/api/run/route', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          language: selectedLanguage,
          code: currentCode,
        }),
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`API error (${response.status}): ${errorText}`);
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      handleRunCode(result);
    } catch (error) {
      console.error('Error running code:', error);
      
      // Create a formatted error result
      const errorResult: CodeExecutionResult = {
        stdout: '',
        stderr: error instanceof Error 
          ? error.message 
          : 'Failed to execute code. Please try again.',
        output: error instanceof Error 
          ? error.message 
          : 'Failed to execute code. Please try again.',
        code: 1,
        signal: null
      };
      
      setConsoleOutput(errorResult);
      setIsRunning(false);
    }
  };
  
  const handleLanguageChange = (language: Language) => {
    // Update selected language
    setSelectedLanguage(language);
    
    console.log(`Switched to ${language}`);

    // Reset the console output when language changes
    setConsoleOutput(undefined);
  };

  // Load a specific question by ID
  const fetchQuestion = async (id: string) => {
    try {
      console.log(`Fetching question with ID: ${id}`);
      setLoadingQuestion(true);
      
      if (!id) {
        console.error('Invalid question ID provided');
        throw new Error('Invalid question ID');
      }
      
      // Log the exact query we're making
      console.log(`Querying questions table for ID: "${id}"`);
      
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .eq('id', id);
      
      if (error) {
        console.error('Error fetching question from Supabase:', error);
        throw error;
      }
      
      console.log(`Query returned ${data?.length || 0} results`);
      
      // Verify we got a valid question with required fields
      if (data && data.length > 0 && data[0].title) {
        const questionData = data[0];
        console.log('Question data loaded:', questionData.title);
        setQuestion(questionData);
        
        // Extract starter code for C++ if available
        const cppStarterCode = questionData.starter_code?.cpp || '';
        setStarterCode(cppStarterCode);
        
        console.log(`Loaded question with C++ starter code: ${cppStarterCode ? 'Yes' : 'No'}`);
      } else {
        console.error('No valid question found with ID:', id);
        // Fall back to random question
        throw new Error('No valid question found');
      }
    } catch (error) {
      console.error('Error fetching question:', error);
      // If there's an error, we'll try to load a random question
      throw error; // Let the caller handle this
    } finally {
      setLoadingQuestion(false);
    }
  };
  
  // Load a random question from the database
  const fetchRandomQuestion = async () => {
    try {
      console.log('Fetching random question');
      setLoadingQuestion(true);
      
      // Try to get a random question from the database
      let randomQuestion = null;
      try {
        randomQuestion = await getRandomQuestion();
        console.log('Random question response:', randomQuestion);
      } catch (error) {
        console.error('Error calling getRandomQuestion:', error);
      }
      
      // If we got a valid question with all required fields
      if (randomQuestion && randomQuestion.title && randomQuestion.description) {
        console.log('Random question loaded successfully:', randomQuestion.title);
        setQuestion(randomQuestion);
        
        // Extract starter code for C++ if available
        const cppStarterCode = randomQuestion.starter_code?.cpp || '';
        setStarterCode(cppStarterCode);
        
        console.log(`Loaded random question with C++ starter code: ${cppStarterCode ? 'Yes' : 'No'}`);
      } else {
        // If we didn't get a valid question, use the mock question
        console.error('Failed to load random question or question data incomplete');
        console.log('Using mock question as fallback');
        
        // Set the mock question
        setQuestion(mockQuestion);
        
        // Set C++ starter code from mock question
        const cppStarterCode = mockQuestion.starter_code?.cpp || '';
        setStarterCode(cppStarterCode);
      }
    } catch (error) {
      console.error('Error in fetchRandomQuestion:', error);
      // If there's an error, we'll use the mock question
      console.log('Using mock question as fallback due to error');
      setQuestion(mockQuestion);
      
      // Set C++ starter code from mock question
      const cppStarterCode = mockQuestion.starter_code?.cpp || '';
      setStarterCode(cppStarterCode);
    } finally {
      setLoadingQuestion(false);
    }
  };

  // Load room data and check if user is allowed to access it
  const fetchRoomData = async (): Promise<boolean> => {
    try {
      if (!user) {
        console.error('No user found');
        setError('Authentication required');
        return false;
      }

      console.log(`Attempting to join room ${roomId} as user ${user.id}`);

      // Try to join the room using the enhanced join_room function
      const { data: joinResult, error: joinError } = await supabase
        .rpc('join_room_enhanced', {
          p_room_id: roomId,
          p_user_id: user.id
        });

      if (joinError) {
        console.error('Error calling join_room_enhanced:', joinError);
        setError(`Failed to join room: ${joinError.message}`);
        return false;
      }

      if (!joinResult?.success) {
        console.error('Failed to join room:', joinResult?.error);
        setError(joinResult?.error || 'Failed to join room');
        return false;
      }

      console.log('Successfully joined room:', joinResult.message);

      // Get comprehensive room data with participant info
      const { data: rooms, error: roomError } = await supabase
        .from('rooms')
        .select(`
          *,
          profiles!rooms_created_by_fkey (
            id,
            display_name,
            email,
            avatar_url
          )
        `)
        .eq('id', roomId)
        .single();

      if (roomError) {
        console.error('Error fetching room details:', roomError);
        setError('Error fetching room details');
        return false;
      }

      if (!rooms) {
        console.error('No room found with ID:', roomId);
        setError('Room not found');
        return false;
      }

      console.log('Room data loaded:', rooms);
      setRoomData(rooms);

      // Get participant information
      if (rooms.participants && rooms.participants.length > 0) {
        setParticipants(rooms.participants);
        
        // Find other participants (not the current user)
        const otherParticipants = rooms.participants.filter((id: string) => id !== user.id);

        if (otherParticipants.length > 0) {
          try {
            const { data: profiles, error: profileError } = await supabase
              .from('profiles')
              .select('id, display_name, email, avatar_url')
              .in('id', otherParticipants);

            if (profileError) {
              console.error('Error fetching participant profiles:', profileError);
              // Non-critical, continue without partner name
            } else if (profiles && profiles.length > 0) {
              const partner = profiles[0];
              setPartnerName(partner.display_name || partner.email || 'Partner');
              console.log('Partner found:', partner.display_name || partner.email);
            }
          } catch (userError) {
            console.error('Error fetching partner info:', userError);
            // Non-critical error, continue without partner name
          }
        }
      }

      // Update user presence (non-critical)
      try {
        await supabase
          .rpc('update_user_presence', {
            p_user_id: user.id,
            p_room_id: roomId
          });
      } catch (presenceError) {
        console.warn('Warning: Error updating presence:', presenceError);
        // Non-critical error, continue
      }

      return true;
    } catch (error) {
      console.error('Unexpected error in fetchRoomData:', error);
      setError('An unexpected error occurred while joining the room');
      return false;
    }
  };
  
  // Initialize the room on component mount
  useEffect(() => {
    const setupRoom = async () => {
      // Skip if already completed or user not loaded
      if (hasSetupCompleted.current || !user) return;
      
      setLoading(true);
      
      try {
        // Mark as completed to prevent re-runs
        hasSetupCompleted.current = true;
        
        // First, fetch room data and verify access
        let hasAccess = await fetchRoomData();
        
        // If room doesn't exist, create it
        if (!hasAccess) {
          console.log(`Room ${roomId} not found, creating it now`);
          
          try {
            // Try to fetch room one more time with admin access to make sure it truly doesn't exist
            const { count, error: countError } = await supabase
              .rpc('check_room_exists', { room_id_param: roomId });
            
            if (countError) {
              console.error('Error checking if room exists:', countError);
              // Continue to create room as fallback
            } else if (count && count > 0) {
              // Room exists but current user can't access it due to RLS
              console.error('Room exists but you don\'t have access to it');
              setError('This room exists but you don\'t have permission to access it.');
              setLoading(false);
              return;
            }
            
            // Create the room using RPC
            const { data: createResult, error: createError } = await supabase
              .rpc('create_room', {
                p_room_id: roomId,
                p_host_user_id: user.id
              });
            
            if (createError) {
              console.error('Error creating room:', createError);
              setError('Error creating room: ' + createError.message);
              setLoading(false);
              return;
            }
            
            if (!createResult?.success) {
              console.error('Failed to create room:', createResult?.error || 'Unknown error');
              setError(createResult?.error || 'Failed to create room');
              setLoading(false);
              return;
            }
            
            console.log(`Room created successfully with ID: ${roomId}`);
            
            // Now try to fetch the room data again
            hasAccess = await fetchRoomData();
          } catch (createError) {
            console.error('Error creating room:', createError);
            setError('Error creating room: ' + String(createError));
            setLoading(false);
            return;
          }
        }
        
        // Then load a question - either the specific one from URL or a random one
        if (questionId) {
          console.log(`Room initialized with question ID from URL: ${questionId}`);
          try {
            await fetchQuestion(questionId);
          } catch (error) {
            console.error('Error fetching question by ID:', error);
            console.log('Falling back to random question');
            await fetchRandomQuestion();
          }
        } else {
          console.log('No question ID in URL, loading random question');
          try {
            await fetchRandomQuestion();
          } catch (error) {
            console.error('Error fetching random question:', error);
            console.log('Falling back to mock question');
            setQuestion(mockQuestion);
          }
        }
        
        // We'll let the separate useEffect handle the fallback to mock question
        // No need for immediate fallback here
      } catch (error) {
        console.error('Error in setupRoom:', error);
        setError('Error setting up room: ' + String(error));
        setLoading(false);
      }
    };
    
    setupRoom();
  }, [user, roomId, router]);
  
  // Ensure we have a question loaded - use ref to prevent re-renders
  useEffect(() => {
    // Only use the mock question as a last resort after a longer timeout
    // and only if we're not currently loading a question
    if (!loading && !loadingQuestion && !question && !hasSetFallbackQuestion.current) {
      const timer = setTimeout(() => {
        if (!question && !hasSetFallbackQuestion.current) {
          console.log('Question still not loaded after extended timeout, using mock question as final fallback');
          hasSetFallbackQuestion.current = true;
          setQuestion(mockQuestion);
        }
      }, 3000); // Give it 3 seconds before falling back to mock
      
      return () => clearTimeout(timer);
    }
  }, [loading, loadingQuestion, question]);
  
  // Fetch room data and question
  useEffect(() => {
    if (authLoading || !user) return;
    if (hasSetupCompleted.current) return;
    
    const fetchRoomData = async (): Promise<void> => {
      try {
        setLoading(true);
        
        // Get room data
        const { data: roomData, error: roomError } = await supabase
          .from('rooms')
          .select('*')
          .eq('id', roomId);
          
        if (roomError) {
          throw roomError;
        }
        
        if (!roomData || roomData.length === 0) {
          throw new Error('Room not found');
        }
        
        const room = roomData[0];
        setParticipants(room.participants || []);
        
        // Check if user is allowed in this room
        if (room.participants && !room.participants.includes(user.id)) {
          throw new Error('You are not allowed to access this room');
        }
        
        // Get question data
        if (room.question_id) {
          const { data: questionData, error: questionError } = await supabase
            .from('questions')
            .select('*')
            .eq('id', room.question_id);
            
          if (questionError) {
            console.error('Error fetching question:', questionError);
          } else if (questionData && questionData.length > 0) {
            setQuestion(questionData[0]);
          } else {
            await fetchRandomQuestion();
          }
        } else {
          await fetchRandomQuestion();
        }
        
        hasSetupCompleted.current = true;
        setLoading(false);
      } catch (err: any) {
        console.error('Error fetching room data:', err);
        setError(err.message || 'Failed to load room data');
        setLoading(false);
        
        // If we failed to load the room data, try again after a delay
        setTimeout(() => {
          hasSetupCompleted.current = false;
        }, 5000);
      }
    };
    
    const fetchRandomQuestion = async () => {
      if (hasSetFallbackQuestion.current) return;
      
      try {
        const { data, error } = await supabase
          .from('questions')
          .select('*')
          .limit(1)
          .single();
          
        if (error) {
          throw error;
        }
        
        if (data) {
          setQuestion(data);
          
          // Update the room with this question
          const { error: updateError } = await supabase
            .from('rooms')
            .update({ question_id: data.id })
            .eq('id', roomId);
            
          if (updateError) {
            console.error('Error updating room with question:', updateError);
          }
          
          hasSetFallbackQuestion.current = true;
        }
      } catch (err) {
        console.error('Error fetching random question:', err);
      }
    };
    
    fetchRoomData();
    
    // Set up reconnection for Supabase Realtime
    const channel = supabase.channel(`room-${roomId}-presence`, {
      config: {
        presence: {
          key: roomId,
        },
      },
    });
    
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        console.log('Presence state updated:', state);
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('User joined:', newPresences);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log('User left:', leftPresences);
      })
      .on('system', { event: 'disconnect' }, () => {
        console.log('Disconnected from Supabase Realtime');
        setReconnecting(true);
      })
      .on('system', { event: 'connected' }, () => {
        console.log('Connected to Supabase Realtime');
        setReconnecting(false);
      });
    
    // Subscribe to the channel
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        // Track user presence
        await channel.track({
          user_id: user.id,
          email: user.email,
          online_at: new Date().toISOString(),
        });
      }
    });
    
    // Clean up
    return () => {
      channel.unsubscribe();
    };
  }, [roomId, user, authLoading]);
  
  // Add heartbeat mechanism for user presence
  useEffect(() => {
    if (!user || !roomId) return;
    
    console.log('Setting up presence heartbeat for user', user.id, 'in room', roomId);
    
    // Update presence immediately
    const updatePresence = async () => {
      try {
        await supabase.rpc('update_user_presence_with_heartbeat', {
          p_user_id: user.id,
          p_room_id: roomId
        });
        console.log('Presence heartbeat sent');
      } catch (error) {
        console.error('Error updating presence:', error);
      }
    };
    
    // Call immediately
    updatePresence();
    
    // Then set up interval (every 30 seconds)
    const heartbeatInterval = setInterval(updatePresence, 30000);
    
    // Clean up
    return () => {
      clearInterval(heartbeatInterval);
    };
  }, [user, roomId]);
  
  // Handle reconnection
  const handleReconnect = async () => {
    setReconnecting(true);
    
    try {
      // Reconnect to Supabase Realtime
      await supabase.removeAllChannels();
      
      // Recreate the channel
      const channel = supabase.channel(`room-${roomId}-presence`, {
        config: {
          presence: {
            key: roomId,
          },
        },
      });
      
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // Track user presence
          await channel.track({
            user_id: user?.id,
            email: user?.email,
            online_at: new Date().toISOString(),
          });
          
          setReconnecting(false);
        } else if (status === 'CHANNEL_ERROR') {
          console.error('Failed to reconnect to Supabase Realtime');
          setReconnecting(false);
        }
      });
    } catch (err) {
      console.error('Error reconnecting:', err);
      setReconnecting(false);
    }
  };

  // Make sure CodeEditor uses dynamic import to avoid SSR issues
  const CodeEditorWithNoSSR = useMemo(() => dynamic(() => import('../../../components/CodeEditor'), { 
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full">
        <LoadingSpinner size="md" />
      </div>
    )
  }), []); // Memoize the dynamic import to avoid recreation

  // Handle loading state
  if (authLoading || loading || !user) {
    console.log("Loading state:", { authLoading, loading, user: !!user });
    return (
      <div className="flex items-center justify-center h-screen bg-dark-200">
        <LoadingSpinner size="lg" />
      </div>
    );
  }
  
  if (error) {
    console.log("Error state:", error);
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          <p>{error}</p>
        </div>
        <button
          onClick={() => window.location.href = '/dashboard'}
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }
  
  console.log("Rendering room with user:", user?.id);
  
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      {/* Reconnection notification */}
      {reconnecting && (
        <div className="bg-yellow-100 border-b border-yellow-400 text-yellow-800 px-4 py-2 flex justify-between items-center">
          <p>Connection lost. Attempting to reconnect...</p>
          <button
            onClick={handleReconnect}
            className="bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-1 rounded text-sm"
          >
            Reconnect Now
          </button>
        </div>
      )}
      
      <header className="bg-dark-100 border-b border-gray-800 py-3 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 w-1/4">
            <Link href="/dashboard" className="text-gray-400 hover:text-white">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="text-lg font-medium truncate">
              Room: {roomData?.id || roomId}
            </h1>
          </div>
          
          {/* Center controls - Timer, Chat, Video Call */}
          <div className="flex items-center justify-center space-x-8 w-1/2">
            {/* Timer with Set Timer option */}
            <div className="flex flex-col items-center">
              <div className="flex items-center justify-center bg-dark-300 rounded-md px-4 py-2 mb-1 shadow-md">
                <Clock className="h-5 w-5 text-gray-300 mr-2" />
                <span className="text-gray-200 font-medium">{formatTime(timer)}</span>
                <button 
                  onClick={() => {
                    const minutes = prompt("Enter timer duration in minutes:", "45");
                    if (minutes && !isNaN(Number(minutes))) {
                      setTimer(Number(minutes) * 60);
                    }
                  }}
                  className="ml-2 text-xs text-gray-400 hover:text-gray-200"
                  title="Set timer duration"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                </button>
              </div>
              <span className="text-xs text-gray-400 font-medium">Set Timer</span>
            </div>
            
            {/* Chat Toggle */}
            <div className="flex flex-col items-center">
              <button
                onClick={() => setShowChatPanel(!showChatPanel)}
                className={`flex items-center justify-center px-4 py-2 rounded-md mb-1 shadow-md ${
                  showChatPanel 
                    ? 'bg-blue-600/50 text-blue-300' 
                    : 'bg-dark-300 text-gray-300 hover:bg-dark-400'
                }`}
              >
                <MessageCircle className="h-5 w-5 mr-2" />
                <span>{showChatPanel ? "Hide Chat" : "Show Chat"}</span>
              </button>
              <span className="text-xs text-gray-400 font-medium">Chat Room</span>
            </div>
            
            {/* Video Call Toggle */}
            <div className="flex flex-col items-center">
              <button
                onClick={() => setShowVideoCall(!showVideoCall)}
                className={`flex items-center justify-center px-4 py-2 rounded-md mb-1 shadow-md ${
                  showVideoCall 
                    ? 'bg-red-600/50 text-red-300' 
                    : 'bg-dark-300 text-gray-300 hover:bg-dark-400'
                }`}
              >
                {showVideoCall ? (
                  <>
                    <VideoOff className="h-5 w-5 mr-2" />
                    <span>End Call</span>
                  </>
                ) : (
                  <>
                    <Video className="h-5 w-5 mr-2" />
                    <span>Start Call</span>
                  </>
                )}
              </button>
              <span className="text-xs text-gray-400 font-medium">Video Call</span>
            </div>
          </div>
          
          {/* Right side - Partner info and status */}
          <div className="flex items-center justify-end space-x-4 w-1/4">
            {partnerName && (
              <div className="flex items-center space-x-2">
                <span className="text-gray-400 text-sm">
                  with {partnerName}
                </span>
                <div className={`w-2 h-2 rounded-full ${
                  reconnecting ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'
                }`} />
              </div>
            )}
          </div>
        </div>
      </header>
      
      {/* Video Call Component */}
      {showVideoCall && (
        <div className="border-b border-gray-800 bg-gradient-to-r from-dark-300/50 to-dark-200/50">
          <div className="max-w-5xl mx-auto">
            <VideoCall 
              roomId={roomId} 
              userName={user?.display_name || user?.email || "Guest User"} 
              userEmail={user?.email || "guest@example.com"} 
              isOpen={showVideoCall} 
            />
          </div>
        </div>
      )}
      
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-col w-1/2 border-r border-gray-800">
          <div className="p-4 border-b border-gray-800 flex justify-between items-center">
            <div>
              <h2 className="text-lg font-medium">{question?.title || 'Loading question...'}</h2>
              <div className="flex mt-1 items-center">
                {question && (
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    question.difficulty === 'easy' ? 'bg-green-900/30 text-green-400' :
                    question.difficulty === 'medium' ? 'bg-yellow-900/30 text-yellow-400' :
                    'bg-red-900/30 text-red-400'
                  }`}>
                    {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
                  </span>
                )}
                {question?.category && (
                  <div className="ml-2 flex gap-1">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-400">
                      {question.category}
                    </span>
                  </div>
                )}
              </div>
            </div>
            
            <button 
              onClick={fetchRandomQuestion}
              disabled={loadingQuestion}
              className="btn-outline flex items-center text-sm"
              title="Get a new question"
            >
              {loadingQuestion ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-1" />
              )}
              Change Question
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 prose prose-invert prose-sm max-w-none">
            {question ? (
              <QuestionPanel question={question} />
            ) : (
              <div className="flex items-center justify-center h-full">
                <LoadingSpinner size="md" />
              </div>
            )}
          </div>
        </div>
        
        <div className={`flex flex-col ${showChatPanel ? 'w-1/4' : 'hidden'}`}>
          <ChatBox roomId={roomId} user={user} />
        </div>
        
        <div className={`flex flex-col ${showChatPanel ? 'w-1/4' : 'w-1/2'}`}>
          <div className="p-4 border-b border-gray-800 flex justify-between items-center">
            <div className="flex items-center">
              <select
                value={selectedLanguage}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="glass-input mr-2 py-1 px-2 text-sm rounded"
              >
                {languageOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            
            <RunCodeButton 
              isRunning={isRunning}
              language={selectedLanguage}
              showLabel={true}
              onClick={runCode}
            />
          </div>
          
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Editor */}
            <div className="flex-1 overflow-hidden" style={{ minHeight: "300px", position: "relative" }}>
              <CodeEditorWithNoSSR {...codeEditorProps} />
            </div>
            
            {/* Resizable handle */}
            <div 
              className="h-2 bg-gray-800 hover:bg-gray-700 cursor-ns-resize flex items-center justify-center"
              onMouseDown={handleResizeStart}
            >
              <div className="w-20 h-1 bg-gray-700 rounded-full"></div>
            </div>
            
            {/* Terminal */}
            <CodeTerminal 
              result={consoleOutput}
              isRunning={isRunning}
              height={consoleHeight}
              onClear={() => setConsoleOutput(undefined)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}