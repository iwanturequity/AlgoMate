'use client';

import React, { useEffect, useState } from 'react';
import { getAwarenessUsers } from '@/lib/yDocProvider';
import { Awareness } from 'y-protocols/awareness';
import Image from 'next/image';
import { User } from '@supabase/supabase-js';
import { AwarenessUser } from '@/types/index';

interface UserPresenceProps {
  awareness?: Awareness | null;
  currentUser?: User | null;
  users?: AwarenessUser[];
}

const UserPresence: React.FC<UserPresenceProps> = ({ awareness, currentUser, users: propUsers }) => {
  const [users, setUsers] = useState<AwarenessUser[]>(propUsers || []);
  
  useEffect(() => {
    if (propUsers) {
      setUsers(propUsers);
      return;
    }
    
    if (!awareness) return;
    
    // Get initial users
    setUsers(getAwarenessUsers(awareness));
    
    // Listen for awareness updates
    const handleAwarenessUpdate = () => {
      setUsers(getAwarenessUsers(awareness));
    };
    
    // Custom events for awareness updates
    const handleCustomAwarenessUpdate = () => {
      setUsers(getAwarenessUsers(awareness));
    };
    
    // Add event listeners
    awareness.on('update', handleAwarenessUpdate);
    document.addEventListener('awareness-updated', handleCustomAwarenessUpdate);
    document.addEventListener('awareness-removed', handleCustomAwarenessUpdate);
    
    return () => {
      // Clean up event listeners
      awareness.off('update', handleAwarenessUpdate);
      document.removeEventListener('awareness-updated', handleCustomAwarenessUpdate);
      document.removeEventListener('awareness-removed', handleCustomAwarenessUpdate);
    };
  }, [awareness, propUsers]);
  
  // Filter out inactive users (those who haven't been active in the last 5 minutes)
  const activeUsers = users.filter(user => {
    if (!user.lastActive) return true;
    const lastActive = new Date(user.lastActive);
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return lastActive > fiveMinutesAgo;
  });
  
  if ((!awareness && !propUsers) || activeUsers.length === 0) {
    return null;
  }
  
  return (
    <div className="user-presence">
      <h3 className="text-sm font-medium mb-2">Connected Users</h3>
      <div className="flex flex-wrap gap-2">
        {activeUsers.map(user => {
          const isCurrentUser = currentUser && user.id === currentUser.id;
          return (
            <div 
              key={user.clientId} 
              className="flex items-center gap-2 px-2 py-1 rounded-md" 
              style={{ backgroundColor: user.color + '33' }}
            >
              {user.avatar ? (
                <div className="w-5 h-5 rounded-full overflow-hidden">
                  <Image 
                    src={user.avatar} 
                    alt={user.name} 
                    width={20} 
                    height={20}
                    className="object-cover"
                  />
                </div>
              ) : (
                <div 
                  className="w-5 h-5 rounded-full flex items-center justify-center text-xs text-white"
                  style={{ backgroundColor: user.color }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xs font-medium">
                {user.name} {isCurrentUser ? '(You)' : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default UserPresence; 