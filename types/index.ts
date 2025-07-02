import { User as SupabaseUser } from '@supabase/supabase-js';
import * as Y from 'yjs';
import { Awareness } from 'y-protocols/awareness';

export interface Profile {
  id: string;
  email?: string;
  display_name?: string;
  avatar_url?: string;
  updated_at?: string;
}

export interface User extends SupabaseUser {
  display_name?: string;
  avatar_url?: string;
}

export interface Room {
  id: string;
  host_user_id: string;
  created_at: string;
  participants: string[];
  question_id?: string;
  language?: string;
  is_active?: boolean;
}

export interface Question {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  created_at: string;
  starter_code?: Record<string, string>;
}

export interface Message {
  id: string;
  room_id: string;
  user_id: string;
  content: string;
  created_at: string;
  user?: {
    email: string;
  };
}

export interface Language {
  id: string;
  name: string;
  version: string;
}

// Helper type for simple language strings
export type LanguageString = string;

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  output: string;
  code: number;
  signal: string | null;
}

export interface MatchQueueEntry {
  user_id: string;
  joined_at: string;
}

export interface CollaborationBinding {
  ydoc: Y.Doc;
  binding?: any;
  awareness: Awareness;
  disconnect: () => void;
  channel?: any;
  status: 'connecting' | 'connected' | 'disconnected';
  reconnect: () => Promise<void>;
}

export interface AwarenessUser {
  clientId: number;
  name: string;
  id: string;
  color: string;
  avatar?: string;
  active: boolean;
  lastActive: string;
}

export interface CodeExecution {
  language: string;
  code: string;
  stdin?: string;
}

export interface UserActivity {
  id: string;
  user_id: string;
  activity_type: 'solved' | 'room_created' | 'room_joined';
  entity_id: string; // question_id or room_id
  entity_title: string;
  created_at: string;
} 