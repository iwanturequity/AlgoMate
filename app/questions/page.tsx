'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Question } from '@/types/index';
import { generateRoomId } from '@/utils/generateRoomId';
import { ArrowRight, Search, Filter, Users, Plus, Clock } from 'lucide-react';

export default function QuestionsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [showJoinRoomModal, setShowJoinRoomModal] = useState(false);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [newRoomName, setNewRoomName] = useState('');

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  // Fetch questions from Supabase
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('questions')
          .select('*')
          .order('created_at');

        if (error) {
          console.error('Error fetching questions:', error);
          return;
        }

        if (data) {
          setQuestions(data);
        }
      } catch (error) {
        console.error('Error fetching questions:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchQuestions();
    }
  }, [user]);

  // Filter questions based on search query and difficulty
  const filteredQuestions = questions.filter(question => {
    const matchesSearch = 
      question.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (question.description && question.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (question.category && question.category.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesDifficulty = 
      difficultyFilter === 'all' || 
      question.difficulty === difficultyFilter;
    
    return matchesSearch && matchesDifficulty;
  });

  // Create a new room with the selected question
  const handleCreateRoom = async (questionId: string) => {
    try {
      console.log(`Creating room with question ID: ${questionId}`);
      
      if (!user) {
        console.error('User not logged in');
        return;
      }
      
      // Generate a room ID
      const roomId = generateRoomId();
      
      // Create the room in the database
      const { error } = await supabase
        .from('rooms')
        .insert([
          {
            id: roomId,
            host_user_id: user.id,
            is_active: true,
            participants: [user.id], // Add current user to participants
          }
        ]);
      
      if (error) {
        console.error('Error creating room:', error);
        return;
      }
      
      console.log(`Room created successfully with ID: ${roomId}`);
      
      // Navigate to the room with the question ID
      router.push(`/room/${roomId}?questionId=${questionId}`);
    } catch (error) {
      console.error('Error in handleCreateRoom:', error);
    }
  };

  // Create a new custom room
  const handleCreateCustomRoom = async () => {
    try {
      if (!newRoomName.trim()) {
        return;
      }
      
      if (!user) {
        console.error('User not logged in');
        return;
      }
      
      // Generate a room ID
      const roomId = generateRoomId();
      
      // Create the room in the database
      const { error } = await supabase
        .from('rooms')
        .insert([
          {
            id: roomId,
            host_user_id: user.id,
            is_active: true,
            name: newRoomName.trim(),
            participants: [user.id], // Add current user to participants
          }
        ]);
      
      if (error) {
        console.error('Error creating custom room:', error);
        return;
      }
      
      console.log(`Custom room created successfully with ID: ${roomId}`);
      
      // Navigate to the room with the name
      router.push(`/room/${roomId}?name=${encodeURIComponent(newRoomName.trim())}`);
      
      // Close the modal
      setShowCreateRoomModal(false);
    } catch (error) {
      console.error('Error in handleCreateCustomRoom:', error);
    }
  };

  // Join an existing room
  const handleJoinRoom = () => {
    if (roomIdInput.trim()) {
      router.push(`/room/${roomIdInput.trim()}`);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-dark-100 to-dark-200">
      <Navbar />
      
      <main className="container mx-auto pt-20 pb-10 px-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
          <h1 className="text-2xl font-bold mb-4 md:mb-0">DSA Interview Questions</h1>
          
          <div className="flex flex-col sm:flex-row gap-3">
            <button 
              onClick={() => setShowCreateRoomModal(true)}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-md flex items-center gap-2 transition-colors"
            >
              <Plus size={16} />
              Create Room
            </button>
            <button 
              onClick={() => setShowJoinRoomModal(true)}
              className="px-4 py-2 bg-dark-400 hover:bg-dark-300 text-white rounded-md flex items-center gap-2 transition-colors"
            >
              <Users size={16} />
              Join Room
            </button>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          {/* Search bar */}
          <div className="relative flex-grow">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Search questions by title, description, or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input pl-10 w-full"
            />
          </div>
          
          {/* Difficulty filter */}
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-gray-400" />
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="glass-input"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        {/* Questions list - Changed to vertical layout */}
        {filteredQuestions.length > 0 ? (
          <div className="flex flex-col gap-4">
            {filteredQuestions.map((question) => (
              <div key={question.id} className="glass-panel">
                <div className="p-4 flex flex-col md:flex-row justify-between">
                  <div className="flex-grow">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-medium">{question.title}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        question.difficulty === 'easy' 
                          ? 'bg-green-600/20 text-green-400'
                          : question.difficulty === 'medium'
                            ? 'bg-yellow-600/20 text-yellow-400' 
                            : 'bg-red-600/20 text-red-400'
                      }`}>
                        {question.difficulty}
                      </span>
                    </div>
                    
                    {/* Display category as a tag since Question type doesn't have tags */}
                    {question.category && (
                      <div className="flex flex-wrap gap-2">
                        <span 
                          className="bg-dark-400/40 text-gray-300 text-xs px-2 py-1 rounded-full"
                        >
                          {question.category}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center mt-4 md:mt-0 md:ml-4">
                    <button
                      onClick={() => handleCreateRoom(question.id)}
                      className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-md flex items-center gap-2 transition-colors"
                    >
                      Start Interview
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-panel p-8 text-center">
            <p className="text-gray-400">
              {loading ? 'Loading questions...' : 'No questions found matching your criteria.'}
            </p>
          </div>
        )}
      </main>

      {/* Join Room Modal */}
      {showJoinRoomModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="glass-panel max-w-md w-full p-6 rounded-lg">
            <h2 className="text-xl font-bold mb-4">Join Interview Room</h2>
            <p className="text-gray-400 mb-4">
              Enter the room ID shared by your interviewer or peer.
            </p>
            
            <input
              type="text"
              placeholder="Room ID"
              value={roomIdInput}
              onChange={(e) => setRoomIdInput(e.target.value)}
              className="glass-input w-full mb-4"
            />
            
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowJoinRoomModal(false)}
                className="px-4 py-2 bg-dark-400 hover:bg-dark-300 text-white rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-md transition-colors"
                disabled={!roomIdInput.trim()}
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Room Modal */}
      {showCreateRoomModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="glass-panel max-w-md w-full p-6 rounded-lg">
            <h2 className="text-xl font-bold mb-4">Create New Room</h2>
            <p className="text-gray-400 mb-4">
              Create a custom interview room without a specific question.
            </p>
            
            <input
              type="text"
              placeholder="Room Name (optional)"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              className="glass-input w-full mb-4"
            />
            
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowCreateRoomModal(false)}
                className="px-4 py-2 bg-dark-400 hover:bg-dark-300 text-white rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateCustomRoom}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-md transition-colors"
              >
                Create Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 