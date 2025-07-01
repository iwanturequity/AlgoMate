'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { BarChart, CheckCircle, Clock, Code, Users, Calendar } from 'lucide-react';
import Link from 'next/link';

interface UserStats {
  totalSolved: number;
  roomsCreated: number;
  totalTime: number; // in minutes
  lastActive: string;
}

interface ActivityItem {
  id: string;
  type: 'solved' | 'room_created' | 'joined';
  title: string;
  timestamp: string;
  details?: string;
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<UserStats>({
    totalSolved: 0,
    roomsCreated: 0,
    totalTime: 0,
    lastActive: new Date().toISOString(),
  });
  const [activities, setActivities] = useState<ActivityItem[]>([]);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  // Fetch user statistics and activity
  useEffect(() => {
    const fetchUserData = async () => {
      if (!user) return;

      try {
        setLoading(true);

        // Fetch rooms created by user
        const { data: rooms, error: roomsError } = await supabase
          .from('rooms')
          .select('*')
          .eq('host_user_id', user.id);

        if (roomsError) {
          console.error('Error fetching rooms:', roomsError);
        }

        // For demo purposes, we'll create mock data
        // In a real app, you would fetch this from your database
        const mockStats: UserStats = {
          totalSolved: 15,
          roomsCreated: rooms?.length || 0,
          totalTime: 320, // minutes
          lastActive: new Date().toISOString(),
        };

        const mockActivities: ActivityItem[] = [
          {
            id: '1',
            type: 'solved',
            title: 'Two Sum',
            timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
            details: 'Easy',
          },
          {
            id: '2',
            type: 'room_created',
            title: 'Binary Search Practice',
            timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
          },
          {
            id: '3',
            type: 'joined',
            title: 'Graph Algorithms',
            timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
          },
          {
            id: '4',
            type: 'solved',
            title: 'Valid Parentheses',
            timestamp: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(), // 10 days ago
            details: 'Medium',
          },
        ];

        setStats(mockStats);
        setActivities(mockActivities);
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchUserData();
    }
  }, [user]);

  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Format time duration
  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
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

      <div className="container mx-auto pt-20 pb-10 px-4">
        <div className="mb-8">
          <h1 className="text-2xl font-bold mb-2">Dashboard</h1>
          <p className="text-gray-400">
            Welcome back, {user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User'}!
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="glass-panel p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-gray-400 text-sm mb-1">Problems Solved</p>
                <h3 className="text-2xl font-bold">{stats.totalSolved}</h3>
              </div>
              <div className="p-2 bg-primary-600/20 rounded-lg">
                <CheckCircle className="h-6 w-6 text-primary-500" />
              </div>
            </div>
          </div>

          <div className="glass-panel p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-gray-400 text-sm mb-1">Rooms Created</p>
                <h3 className="text-2xl font-bold">{stats.roomsCreated}</h3>
              </div>
              <div className="p-2 bg-green-600/20 rounded-lg">
                <Users className="h-6 w-6 text-green-500" />
              </div>
            </div>
          </div>

          <div className="glass-panel p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-gray-400 text-sm mb-1">Total Time</p>
                <h3 className="text-2xl font-bold">{formatTime(stats.totalTime)}</h3>
              </div>
              <div className="p-2 bg-blue-600/20 rounded-lg">
                <Clock className="h-6 w-6 text-blue-500" />
              </div>
            </div>
          </div>

          <div className="glass-panel p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-gray-400 text-sm mb-1">Last Active</p>
                <h3 className="text-xl font-bold">{formatDate(stats.lastActive)}</h3>
              </div>
              <div className="p-2 bg-yellow-600/20 rounded-lg">
                <Calendar className="h-6 w-6 text-yellow-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="glass-panel p-6 mb-8">
          <h2 className="text-xl font-bold mb-4">Recent Activity</h2>

          <div className="space-y-4">
            {activities.length > 0 ? (
              activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-4 pb-4 border-b border-gray-800/30 last:border-0">
                  <div className={`p-2 rounded-lg ${
                    activity.type === 'solved' 
                      ? 'bg-primary-600/20' 
                      : activity.type === 'room_created'
                        ? 'bg-green-600/20'
                        : 'bg-blue-600/20'
                  }`}>
                    {activity.type === 'solved' ? (
                      <CheckCircle className="h-5 w-5 text-primary-500" />
                    ) : activity.type === 'room_created' ? (
                      <Users className="h-5 w-5 text-green-500" />
                    ) : (
                      <Code className="h-5 w-5 text-blue-500" />
                    )}
                  </div>
                  
                  <div className="flex-grow">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">
                          {activity.type === 'solved' 
                            ? `Solved: ${activity.title}`
                            : activity.type === 'room_created'
                              ? `Created Room: ${activity.title}`
                              : `Joined Room: ${activity.title}`
                          }
                        </p>
                        {activity.details && (
                          <p className="text-sm text-gray-400">{activity.details}</p>
                        )}
                      </div>
                      <span className="text-sm text-gray-400">{formatDate(activity.timestamp)}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-400 text-center py-4">No recent activity</p>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-bold mb-4">Quick Actions</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link 
              href="/questions" 
              className="glass-panel p-4 hover:bg-dark-300/50 transition-colors flex items-center gap-3"
            >
              <div className="p-2 bg-primary-600/20 rounded-lg">
                <CheckCircle className="h-5 w-5 text-primary-500" />
              </div>
              <span>Browse Questions</span>
            </Link>
            
            <Link 
              href="/find-match" 
              className="glass-panel p-4 hover:bg-dark-300/50 transition-colors flex items-center gap-3"
            >
              <div className="p-2 bg-green-600/20 rounded-lg">
                <Users className="h-5 w-5 text-green-500" />
              </div>
              <span>Find a Match</span>
            </Link>
            
            <button 
              onClick={() => router.push(`/room/${Math.random().toString(36).substring(2, 10)}`)}
              className="glass-panel p-4 hover:bg-dark-300/50 transition-colors flex items-center gap-3"
            >
              <div className="p-2 bg-blue-600/20 rounded-lg">
                <Code className="h-5 w-5 text-blue-500" />
              </div>
              <span>Create New Room</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
} 