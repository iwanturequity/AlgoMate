export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      rooms: {
        Row: {
          id: string
          host_user_id: string
          guest_user_id: string | null
          is_active: boolean
          created_at: string
        }
        Insert: {
          id: string
          host_user_id: string
          guest_user_id?: string | null
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          host_user_id?: string
          guest_user_id?: string | null
          is_active?: boolean
          created_at?: string
        }
      }
      match_queue: {
        Row: {
          id: string
          user_id: string
          status: 'waiting' | 'matched' | 'cancelled'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          status: 'waiting' | 'matched' | 'cancelled'
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          status?: 'waiting' | 'matched' | 'cancelled'
          created_at?: string
        }
      }
      questions: {
        Row: {
          id: string
          title: string
          description: string
          difficulty: 'easy' | 'medium' | 'hard'
          tags: string[] | null
          solution_code: string | null
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          description: string
          difficulty: 'easy' | 'medium' | 'hard'
          tags?: string[] | null
          solution_code?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          description?: string
          difficulty?: 'easy' | 'medium' | 'hard'
          tags?: string[] | null
          solution_code?: string | null
          created_at?: string
        }
      }
      messages: {
        Row: {
          id: string
          room_id: string
          user_id: string
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          room_id: string
          user_id: string
          content: string
          created_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          user_id?: string
          content?: string
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
} 