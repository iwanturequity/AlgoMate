'use client';

import { useState, useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { User, Message } from '@/types/index';

interface ChatBoxProps {
  roomId: string;
  user: User | null;
}

const ChatBox = ({ roomId, user }: ChatBoxProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'reconnecting'>('connected');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch existing messages and set up real-time subscription
  useEffect(() => {
    if (!user) return;

    const fetchMessages = async () => {
      try {
        setLoading(true);
        
        // Get existing messages without trying to join with user table
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('room_id', roomId)
          .order('created_at', { ascending: true });

        if (error) {
          throw error;
        }

        // Fetch user emails in a separate query
        const userIds = Array.from(new Set(data.map(msg => msg.user_id)));
        const { data: userData, error: userError } = await supabase
          .from('profiles')  // Use profiles table instead of users
          .select('id, email')
          .in('id', userIds);

        if (userError) {
          console.warn('Error fetching user data:', userError);
          // Continue without user data rather than failing completely
        }

        // Create a map of user IDs to emails for easy lookup
        const userMap = new Map();
        if (userData) {
          userData.forEach(u => userMap.set(u.id, u.email));
        }

        // Type assertion to ensure proper typing
        const typedMessages = data?.map(item => {
          return {
            id: item.id,
            room_id: item.room_id,
            user_id: item.user_id,
            content: item.content,
            created_at: item.created_at,
            user: userMap.has(item.user_id) ? { email: userMap.get(item.user_id) } : undefined
          };
        }) as Message[] || [];
        
        setMessages(typedMessages);
        setLoading(false);
      } catch (err: any) {
        console.error('Error fetching messages:', err);
        setError(err.message);
        setLoading(false);
      }
    };

    const setupRealtimeSubscription = () => {
      // Clean up any existing subscription
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }

      // Create a channel with a stable name to prevent reconnection loops
      const channel = supabase.channel(`room-${roomId}-messages-stable`, {
        config: {
          broadcast: { self: false },
        },
      });

      // Subscribe to INSERT events
      channel
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `room_id=eq.${roomId}`,
          },
          async (payload) => {
            // Get the user information for the new message
            const { data: userData } = await supabase
              .from('profiles')  // Use profiles table instead of users
              .select('email')
              .eq('id', payload.new.user_id)
              .single();

            // Add the new message to the state with proper typing
            const newMessage: Message = {
              id: payload.new.id,
              room_id: payload.new.room_id,
              user_id: payload.new.user_id,
              content: payload.new.content,
              created_at: payload.new.created_at,
              user: userData ? { email: userData.email } : undefined
            };

            setMessages((prevMessages) => [...prevMessages, newMessage]);
          }
        )
        .on('system', { event: 'disconnect' }, () => {
          console.log('Disconnected from chat channel');
          setConnectionStatus('disconnected');
        })
        .on('system', { event: 'connected' }, () => {
          console.log('Connected to chat channel');
          setConnectionStatus('connected');
        });

      // Subscribe to the channel
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Subscribed to chat messages');
          setConnectionStatus('connected');
        } else if (status === 'CHANNEL_ERROR') {
          console.error('Error subscribing to chat messages');
          setConnectionStatus('disconnected');
        }
      });

      // Store the channel reference for cleanup
      channelRef.current = channel;
    };

    fetchMessages();
    setupRealtimeSubscription();

    // Clean up subscription when component unmounts
    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }
    };
  }, [roomId, user]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newMessage.trim() || !user) return;

    try {
      // Insert the new message
      const { error } = await supabase.from('messages').insert({
        room_id: roomId,
        user_id: user.id,
        content: newMessage.trim(),
      });

      if (error) {
        throw error;
      }

      // Clear the input field
      setNewMessage('');
    } catch (err: any) {
      console.error('Error sending message:', err);
      setError(err.message);
    }
  };

  const handleReconnect = async () => {
    if (!channelRef.current) return;
    
    setConnectionStatus('reconnecting');
    
    try {
      // Unsubscribe from the current channel
      await channelRef.current.unsubscribe();
      
      // Create a new channel
      const channel = supabase.channel(`room-${roomId}-messages-stable`, {
        config: {
          broadcast: { self: false },
        },
      });
      
      // Subscribe to INSERT events
      channel
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `room_id=eq.${roomId}`,
          },
          async (payload) => {
            // Get the user information for the new message
            const { data: userData } = await supabase
              .from('profiles')  // Use profiles table instead of users
              .select('email')
              .eq('id', payload.new.user_id)
              .single();

            // Add the new message to the state with proper typing
            const newMessage: Message = {
              id: payload.new.id,
              room_id: payload.new.room_id,
              user_id: payload.new.user_id,
              content: payload.new.content,
              created_at: payload.new.created_at,
              user: userData ? { email: userData.email } : undefined
            };

            setMessages((prevMessages) => [...prevMessages, newMessage]);
          }
        );
      
      // Subscribe to the channel
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Resubscribed to chat messages');
          setConnectionStatus('connected');
        } else if (status === 'CHANNEL_ERROR') {
          console.error('Error resubscribing to chat messages');
          setConnectionStatus('disconnected');
        }
      });
      
      // Update the channel reference
      channelRef.current = channel;
    } catch (err) {
      console.error('Error reconnecting to chat:', err);
      setConnectionStatus('disconnected');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(e);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-800">
      <div className="flex items-center justify-between p-3 border-b border-gray-300 dark:border-gray-700">
        <h3 className="text-lg font-medium">Chat</h3>
        {connectionStatus !== 'connected' && (
          <div className="flex items-center">
            <span className={`w-2 h-2 rounded-full mr-2 ${
              connectionStatus === 'reconnecting' ? 'bg-yellow-500' : 'bg-red-500'
            }`}></span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {connectionStatus === 'reconnecting' ? 'Reconnecting...' : 'Disconnected'}
            </span>
            {connectionStatus === 'disconnected' && (
              <button
                onClick={handleReconnect}
                className="ml-2 text-xs bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded"
              >
                Reconnect
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="flex justify-center items-center h-full">
            <span className="text-gray-500 dark:text-gray-400">Loading messages...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex justify-center items-center h-full">
            <span className="text-gray-500 dark:text-gray-400">No messages yet. Start the conversation!</span>
          </div>
        ) : (
          messages.map((message) => {
            const isCurrentUser = message.user_id === user?.id;
            return (
              <div
                key={message.id}
                className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[70%] rounded-lg px-4 py-2 ${
                    isCurrentUser
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white'
                  }`}
                >
                  {!isCurrentUser && message.user?.email && (
                    <div className="text-xs font-medium mb-1">
                      {message.user.email.split('@')[0]}
                    </div>
                  )}
                  <div>{message.content}</div>
                  <div className="text-xs opacity-70 text-right mt-1">
                    {new Date(message.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSendMessage} className="border-t border-gray-300 dark:border-gray-700 p-3">
        <div className="flex">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 rounded-l-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={connectionStatus !== 'connected'}
          />
          <button
            type="submit"
            className={`rounded-r-md px-4 py-2 ${
              connectionStatus === 'connected'
                ? 'bg-blue-500 hover:bg-blue-600 text-white'
                : 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
            }`}
            disabled={connectionStatus !== 'connected'}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        {error && (
          <p className="text-red-500 text-xs mt-1">{error}</p>
        )}
      </form>
    </div>
  );
};

export default ChatBox; 