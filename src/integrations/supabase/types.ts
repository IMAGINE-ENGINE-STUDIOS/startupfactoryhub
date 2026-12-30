export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      accelerator_cohorts: {
        Row: {
          accelerator_id: string
          application_deadline: string | null
          created_at: string | null
          current_startups: number | null
          description: string | null
          end_date: string | null
          enrollment_fee: number | null
          equity_percentage: number | null
          focus_industries: string[] | null
          funding_per_startup: number | null
          id: string
          max_startups: number | null
          name: string
          payment_duration_months: number | null
          payment_type: string | null
          start_date: string | null
          status: string | null
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          accelerator_id: string
          application_deadline?: string | null
          created_at?: string | null
          current_startups?: number | null
          description?: string | null
          end_date?: string | null
          enrollment_fee?: number | null
          equity_percentage?: number | null
          focus_industries?: string[] | null
          funding_per_startup?: number | null
          id?: string
          max_startups?: number | null
          name: string
          payment_duration_months?: number | null
          payment_type?: string | null
          start_date?: string | null
          status?: string | null
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string | null
        }
        Update: {
          accelerator_id?: string
          application_deadline?: string | null
          created_at?: string | null
          current_startups?: number | null
          description?: string | null
          end_date?: string | null
          enrollment_fee?: number | null
          equity_percentage?: number | null
          focus_industries?: string[] | null
          funding_per_startup?: number | null
          id?: string
          max_startups?: number | null
          name?: string
          payment_duration_months?: number | null
          payment_type?: string | null
          start_date?: string | null
          status?: string | null
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accelerator_cohorts_accelerator_id_fkey"
            columns: ["accelerator_id"]
            isOneToOne: false
            referencedRelation: "accelerator_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      accelerator_profiles: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          created_at: string | null
          description: string | null
          equity_percentage: number | null
          external_link: string | null
          founded_year: number | null
          funding_offered: number | null
          id: string
          industries_focus: string[] | null
          is_accepting_applications: boolean | null
          latitude: number | null
          location: string | null
          logo_url: string | null
          longitude: number | null
          organization_name: string
          program_duration: string | null
          total_cohorts: number | null
          total_funding_raised: number | null
          total_startups_supported: number | null
          updated_at: string | null
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          description?: string | null
          equity_percentage?: number | null
          external_link?: string | null
          founded_year?: number | null
          funding_offered?: number | null
          id?: string
          industries_focus?: string[] | null
          is_accepting_applications?: boolean | null
          latitude?: number | null
          location?: string | null
          logo_url?: string | null
          longitude?: number | null
          organization_name: string
          program_duration?: string | null
          total_cohorts?: number | null
          total_funding_raised?: number | null
          total_startups_supported?: number | null
          updated_at?: string | null
          user_id: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          description?: string | null
          equity_percentage?: number | null
          external_link?: string | null
          founded_year?: number | null
          funding_offered?: number | null
          id?: string
          industries_focus?: string[] | null
          is_accepting_applications?: boolean | null
          latitude?: number | null
          location?: string | null
          logo_url?: string | null
          longitude?: number | null
          organization_name?: string
          program_duration?: string | null
          total_cohorts?: number | null
          total_funding_raised?: number | null
          total_startups_supported?: number | null
          updated_at?: string | null
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      accelerator_resources: {
        Row: {
          accelerator_id: string
          contact_email: string | null
          created_at: string | null
          description: string | null
          discount_details: string | null
          id: string
          is_active: boolean | null
          logo_url: string | null
          promo_code: string | null
          resource_type: string
          title: string
          updated_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          accelerator_id: string
          contact_email?: string | null
          created_at?: string | null
          description?: string | null
          discount_details?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          promo_code?: string | null
          resource_type?: string
          title: string
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          accelerator_id?: string
          contact_email?: string | null
          created_at?: string | null
          description?: string | null
          discount_details?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          promo_code?: string | null
          resource_type?: string
          title?: string
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accelerator_resources_accelerator_id_fkey"
            columns: ["accelerator_id"]
            isOneToOne: false
            referencedRelation: "accelerator_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      account_link_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          user_id?: string
        }
        Relationships: []
      }
      account_links: {
        Row: {
          created_at: string
          group_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          user_id?: string
        }
        Relationships: []
      }
      achievements: {
        Row: {
          achievement_type: string
          created_at: string | null
          description: string | null
          earned_at: string | null
          icon: string | null
          id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_type: string
          created_at?: string | null
          description?: string | null
          earned_at?: string | null
          icon?: string | null
          id?: string
          title: string
          user_id: string
        }
        Update: {
          achievement_type?: string
          created_at?: string | null
          description?: string | null
          earned_at?: string | null
          icon?: string | null
          id?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_audit_logs: {
        Row: {
          action_type: string
          admin_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          ip_address: string | null
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          admin_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action_type?: string
          admin_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          description: string | null
          id: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: []
      }
      advisor_achievements: {
        Row: {
          created_at: string | null
          date: string
          description: string | null
          icon: string | null
          id: string
          organization: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date: string
          description?: string | null
          icon?: string | null
          id?: string
          organization?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          date?: string
          description?: string | null
          icon?: string | null
          id?: string
          organization?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      advisor_education: {
        Row: {
          created_at: string | null
          degree: string
          description: string | null
          end_date: string | null
          field_of_study: string | null
          id: string
          institution: string
          start_date: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          degree: string
          description?: string | null
          end_date?: string | null
          field_of_study?: string | null
          id?: string
          institution: string
          start_date: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          degree?: string
          description?: string | null
          end_date?: string | null
          field_of_study?: string | null
          id?: string
          institution?: string
          start_date?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      advisor_experiences: {
        Row: {
          company: string
          created_at: string | null
          description: string | null
          end_date: string | null
          id: string
          is_current: boolean | null
          location: string | null
          start_date: string
          title: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          location?: string | null
          start_date: string
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          company?: string
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          location?: string | null
          start_date?: string
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      advisor_job_tasks: {
        Row: {
          advisor_id: string
          completed: boolean | null
          completed_at: string | null
          created_at: string | null
          id: string
          task_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          advisor_id: string
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          task_id: string
          updated_at?: string | null
        }
        Update: {
          advisor_id?: string
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          task_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advisor_job_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "job_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      advisor_skills: {
        Row: {
          category: string | null
          created_at: string | null
          endorsement_count: number | null
          id: string
          skill_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          endorsement_count?: number | null
          id?: string
          skill_name: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          endorsement_count?: number | null
          id?: string
          skill_name?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_conversations: {
        Row: {
          agent_id: string | null
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_conversations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "call_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          provider: string | null
          role: string
          steps: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          provider?: string | null
          role: string
          steps?: Json | null
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          provider?: string | null
          role?: string
          steps?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_task_steps: {
        Row: {
          args: Json | null
          created_at: string
          id: string
          result_summary: string | null
          task_id: string
          tool: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          args?: Json | null
          created_at?: string
          id?: string
          result_summary?: string | null
          task_id: string
          tool?: string | null
          user_id: string
        }
        Update: {
          args?: Json | null
          created_at?: string
          id?: string
          result_summary?: string | null
          task_id?: string
          tool?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_task_steps_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "agent_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tasks: {
        Row: {
          agent_id: string | null
          conversation_id: string | null
          created_at: string
          credits_charged: number
          error: string | null
          finished_at: string | null
          history: Json | null
          id: string
          result: Json | null
          started_at: string | null
          status: string
          task: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          conversation_id?: string | null
          created_at?: string
          credits_charged?: number
          error?: string | null
          finished_at?: string | null
          history?: Json | null
          id?: string
          result?: Json | null
          started_at?: string | null
          status?: string
          task: string
          user_id: string
        }
        Update: {
          agent_id?: string | null
          conversation_id?: string | null
          created_at?: string
          credits_charged?: number
          error?: string | null
          finished_at?: string | null
          history?: Json | null
          id?: string
          result?: Json | null
          started_at?: string | null
          status?: string
          task?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_tasks_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "call_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversations: {
        Row: {
          context: Json | null
          conversation_type: string
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: Json | null
          conversation_type: string
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          context?: Json | null
          conversation_type?: string
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_credit_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          reason: string
          ref: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          reason: string
          ref?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          ref?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_documents: {
        Row: {
          content: string
          created_at: string
          document_type: string | null
          embeddings: Json | null
          file_url: string | null
          id: string
          metadata: Json | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          document_type?: string | null
          embeddings?: Json | null
          file_url?: string | null
          id?: string
          metadata?: Json | null
          title: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          document_type?: string | null
          embeddings?: Json | null
          file_url?: string | null
          id?: string
          metadata?: Json | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_insights: {
        Row: {
          content_id: string | null
          content_type: string
          created_at: string
          id: string
          insight_data: NonNullable<Json>
          insight_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          content_type: string
          created_at?: string
          id?: string
          insight_data: NonNullable<Json>
          insight_type: string
          user_id: string
        }
        Update: {
          content_id?: string | null
          content_type?: string
          created_at?: string
          id?: string
          insight_data?: NonNullable<Json>
          insight_type?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: Json | null
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_summaries: {
        Row: {
          created_at: string
          id: string
          key_points: Json | null
          original_text: string
          source_id: string | null
          source_type: string
          summary_text: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_points?: Json | null
          original_text: string
          source_id?: string | null
          source_type: string
          summary_text: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_points?: Json | null
          original_text?: string
          source_id?: string | null
          source_type?: string
          summary_text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_task_automations: {
        Row: {
          action_config: NonNullable<Json>
          action_type: string
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          trigger_config: NonNullable<Json>
          trigger_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_config: NonNullable<Json>
          action_type: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          trigger_config: NonNullable<Json>
          trigger_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_config?: NonNullable<Json>
          action_type?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          trigger_config?: NonNullable<Json>
          trigger_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_translations: {
        Row: {
          created_at: string
          id: string
          original_text: string
          source_language: string
          target_language: string
          translated_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          original_text: string
          source_language: string
          target_language: string
          translated_text: string
        }
        Update: {
          created_at?: string
          id?: string
          original_text?: string
          source_language?: string
          target_language?: string
          translated_text?: string
        }
        Relationships: []
      }
      api_usage_logs: {
        Row: {
          created_at: string | null
          endpoint: string | null
          estimated_cost: number | null
          id: string
          metadata: Json | null
          request_count: number | null
          service_name: string
          tokens_used: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          endpoint?: string | null
          estimated_cost?: number | null
          id?: string
          metadata?: Json | null
          request_count?: number | null
          service_name: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          endpoint?: string | null
          estimated_cost?: number | null
          id?: string
          metadata?: Json | null
          request_count?: number | null
          service_name?: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      application_invitations: {
        Row: {
          accepted_at: string | null
          applicant_email: string
          application_id: string
          created_at: string | null
          expires_at: string
          id: string
          invitation_token: string
          invited_at: string | null
          linked_user_id: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          applicant_email: string
          application_id: string
          created_at?: string | null
          expires_at: string
          id?: string
          invitation_token: string
          invited_at?: string | null
          linked_user_id?: string | null
          status?: string | null
        }
        Update: {
          accepted_at?: string | null
          applicant_email?: string
          application_id?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_at?: string | null
          linked_user_id?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_invitations_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "public_job_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      ar_drop_comments: {
        Row: {
          created_at: string
          drop_id: string
          id: string
          message: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drop_id: string
          id?: string
          message: string
          user_id: string
        }
        Update: {
          created_at?: string
          drop_id?: string
          id?: string
          message?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ar_drop_comments_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: false
            referencedRelation: "ar_drops"
            referencedColumns: ["id"]
          },
        ]
      }
      ar_drops: {
        Row: {
          altitude: number | null
          altitude_m: number
          color: string | null
          content_type: string
          content_url: string | null
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          latitude: number
          longitude: number
          pitch_deg: number
          placement_mode: string
          rotation: number | null
          scale: number | null
          size_m: number
          thumbnail_url: string | null
          title: string
          updated_at: string
          user_id: string
          yaw_deg: number
        }
        ComputedFields: never
        Insert: {
          altitude?: number | null
          altitude_m?: number
          color?: string | null
          content_type: string
          content_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          latitude: number
          longitude: number
          pitch_deg?: number
          placement_mode?: string
          rotation?: number | null
          scale?: number | null
          size_m?: number
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          user_id: string
          yaw_deg?: number
        }
        Update: {
          altitude?: number | null
          altitude_m?: number
          color?: string | null
          content_type?: string
          content_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          latitude?: number
          longitude?: number
          pitch_deg?: number
          placement_mode?: string
          rotation?: number | null
          scale?: number | null
          size_m?: number
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          yaw_deg?: number
        }
        Relationships: []
      }
      artemis_visitor_log: {
        Row: {
          entered_at: string
          id: string
          last_seen_at: string
          session_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          entered_at?: string
          id?: string
          last_seen_at?: string
          session_id: string
          user_id?: string | null
        }
        Update: {
          entered_at?: string
          id?: string
          last_seen_at?: string
          session_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      artemis_watch_party_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      blog_comments: {
        Row: {
          content: string
          created_at: string
          guest_name: string | null
          id: string
          post_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          guest_name?: string | null
          id?: string
          post_id: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          guest_name?: string | null
          id?: string
          post_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_likes: {
        Row: {
          created_at: string
          guest_identifier: string | null
          id: string
          post_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guest_identifier?: string | null
          id?: string
          post_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          guest_identifier?: string | null
          id?: string
          post_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          comments_count: number
          content: string
          created_at: string
          guest_name: string | null
          id: string
          likes_count: number
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          comments_count?: number
          content: string
          created_at?: string
          guest_name?: string | null
          id?: string
          likes_count?: number
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          comments_count?: number
          content?: string
          created_at?: string
          guest_name?: string | null
          id?: string
          likes_count?: number
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      calendar_blocked_times: {
        Row: {
          blocked_date: string
          created_at: string | null
          end_time: string | null
          id: string
          reason: string | null
          start_time: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_date: string
          created_at?: string | null
          end_time?: string | null
          id?: string
          reason?: string | null
          start_time?: string | null
          user_id: string
        }
        Update: {
          blocked_date?: string
          created_at?: string | null
          end_time?: string | null
          id?: string
          reason?: string | null
          start_time?: string | null
          user_id?: string
        }
        Relationships: []
      }
      calendar_booking_settings: {
        Row: {
          booking_slug: string
          buffer_minutes: number
          created_at: string
          default_duration: number
          google_calendar_connected: boolean
          id: string
          is_booking_enabled: boolean
          microsoft_calendar_connected: boolean
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_slug: string
          buffer_minutes?: number
          created_at?: string
          default_duration?: number
          google_calendar_connected?: boolean
          id?: string
          is_booking_enabled?: boolean
          microsoft_calendar_connected?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          booking_slug?: string
          buffer_minutes?: number
          created_at?: string
          default_duration?: number
          google_calendar_connected?: boolean
          id?: string
          is_booking_enabled?: boolean
          microsoft_calendar_connected?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      calendar_bookings: {
        Row: {
          booker_email: string
          booker_id: string | null
          booker_name: string
          created_at: string
          duration_minutes: number
          host_id: string
          id: string
          location: string | null
          location_lat: number | null
          location_lng: number | null
          meeting_link: string | null
          meeting_type: string
          notes: string | null
          scheduled_at: string
          status: string
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          booker_email: string
          booker_id?: string | null
          booker_name: string
          created_at?: string
          duration_minutes?: number
          host_id: string
          id?: string
          location?: string | null
          location_lat?: number | null
          location_lng?: number | null
          meeting_link?: string | null
          meeting_type?: string
          notes?: string | null
          scheduled_at: string
          status?: string
          topic?: string | null
        }
        Update: {
          booker_email?: string
          booker_id?: string | null
          booker_name?: string
          created_at?: string
          duration_minutes?: number
          host_id?: string
          id?: string
          location?: string | null
          location_lat?: number | null
          location_lng?: number | null
          meeting_link?: string | null
          meeting_type?: string
          notes?: string | null
          scheduled_at?: string
          status?: string
          topic?: string | null
        }
        Relationships: []
      }
      call_agent_runs: {
        Row: {
          agent_id: string | null
          completion_tokens: number | null
          created_at: string
          credits_charged: number
          id: string
          input: string | null
          output: string | null
          prompt_tokens: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          completion_tokens?: number | null
          created_at?: string
          credits_charged?: number
          id?: string
          input?: string | null
          output?: string | null
          prompt_tokens?: number | null
          status?: string
          user_id: string
        }
        Update: {
          agent_id?: string | null
          completion_tokens?: number | null
          created_at?: string
          credits_charged?: number
          id?: string
          input?: string | null
          output?: string | null
          prompt_tokens?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_agent_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "call_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      call_agent_shares: {
        Row: {
          agent_id: string
          created_at: string
          id: string
          owner_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          id?: string
          owner_id: string
          token: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_agent_shares_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "call_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      call_agents: {
        Row: {
          coordination: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          max_tokens: number
          model: string
          name: string
          system_prompt: string
          temperature: number
          tools: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coordination?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_tokens?: number
          model?: string
          name: string
          system_prompt?: string
          temperature?: number
          tools?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          coordination?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_tokens?: number
          model?: string
          name?: string
          system_prompt?: string
          temperature?: number
          tools?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      camera_catalog: {
        Row: {
          country: string | null
          created_at: string | null
          feed_status: string | null
          id: string
          image_url: string
          last_seen_at: string | null
          lat: number
          lng: number
          name: string
          refresh_rate: number | null
          region: string | null
          source: string
          stream_url: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string | null
          feed_status?: string | null
          id: string
          image_url: string
          last_seen_at?: string | null
          lat: number
          lng: number
          name: string
          refresh_rate?: number | null
          region?: string | null
          source: string
          stream_url?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string | null
          feed_status?: string | null
          id?: string
          image_url?: string
          last_seen_at?: string | null
          lat?: number
          lng?: number
          name?: string
          refresh_rate?: number | null
          region?: string | null
          source?: string
          stream_url?: string | null
        }
        Relationships: []
      }
      camera_snapshots: {
        Row: {
          camera_id: string
          captured_at: string
          created_at: string | null
          file_size: number | null
          id: string
          storage_path: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          camera_id: string
          captured_at?: string
          created_at?: string | null
          file_size?: number | null
          id?: string
          storage_path: string
          user_id?: string | null
        }
        Update: {
          camera_id?: string
          captured_at?: string
          created_at?: string | null
          file_size?: number | null
          id?: string
          storage_path?: string
          user_id?: string | null
        }
        Relationships: []
      }
      camera_sync_status: {
        Row: {
          camera_count: number | null
          created_at: string | null
          last_error: string | null
          last_success_at: string | null
          last_sync_at: string | null
          source_name: string
          sync_duration_ms: number | null
        }
        ComputedFields: never
        Insert: {
          camera_count?: number | null
          created_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
          last_sync_at?: string | null
          source_name: string
          sync_duration_ms?: number | null
        }
        Update: {
          camera_count?: number | null
          created_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
          last_sync_at?: string | null
          source_name?: string
          sync_duration_ms?: number | null
        }
        Relationships: []
      }
      campaign_link_clicks: {
        Row: {
          campaign: string
          created_at: string
          id: string
          landing_path: string | null
          medium: string | null
          referrer: string | null
          source: string | null
          tracking_code: string
          visitor_key: string | null
        }
        ComputedFields: never
        Insert: {
          campaign: string
          created_at?: string
          id?: string
          landing_path?: string | null
          medium?: string | null
          referrer?: string | null
          source?: string | null
          tracking_code: string
          visitor_key?: string | null
        }
        Update: {
          campaign?: string
          created_at?: string
          id?: string
          landing_path?: string | null
          medium?: string | null
          referrer?: string | null
          source?: string | null
          tracking_code?: string
          visitor_key?: string | null
        }
        Relationships: []
      }
      certificates: {
        Row: {
          certificate_url: string | null
          course_id: string
          created_at: string | null
          id: string
          issued_at: string | null
          student_id: string
          verification_code: string | null
        }
        ComputedFields: never
        Insert: {
          certificate_url?: string | null
          course_id: string
          created_at?: string | null
          id?: string
          issued_at?: string | null
          student_id: string
          verification_code?: string | null
        }
        Update: {
          certificate_url?: string | null
          course_id?: string
          created_at?: string | null
          id?: string
          issued_at?: string | null
          student_id?: string
          verification_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_applications: {
        Row: {
          applicant_user_id: string
          application_answers: Json | null
          applied_at: string | null
          cohort_id: string
          created_at: string | null
          id: string
          interview_date: string | null
          pitch_deck_url: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          startup_id: string
          status: string | null
          updated_at: string | null
          video_pitch_url: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_user_id: string
          application_answers?: Json | null
          applied_at?: string | null
          cohort_id: string
          created_at?: string | null
          id?: string
          interview_date?: string | null
          pitch_deck_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          startup_id: string
          status?: string | null
          updated_at?: string | null
          video_pitch_url?: string | null
        }
        Update: {
          applicant_user_id?: string
          application_answers?: Json | null
          applied_at?: string | null
          cohort_id?: string
          created_at?: string | null
          id?: string
          interview_date?: string | null
          pitch_deck_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          startup_id?: string
          status?: string | null
          updated_at?: string | null
          video_pitch_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_applications_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "accelerator_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_applications_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_resource_access: {
        Row: {
          cohort_id: string
          granted_at: string | null
          granted_by: string | null
          id: string
          resource_id: string
        }
        ComputedFields: never
        Insert: {
          cohort_id: string
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          resource_id: string
        }
        Update: {
          cohort_id?: string
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          resource_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_resource_access_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "accelerator_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_resource_access_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "accelerator_resources"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_startups: {
        Row: {
          cohort_id: string
          company_id: string | null
          created_at: string | null
          current_stage: string | null
          demo_day_slot: string | null
          equity_given: number | null
          external_company_industry: string | null
          external_company_logo: string | null
          external_company_name: string | null
          external_company_website: string | null
          funding_received: number | null
          graduation_date: string | null
          graduation_year: number | null
          id: string
          is_manual_entry: boolean | null
          joined_at: string | null
          notes: string | null
          payment_completed_at: string | null
          payment_status: string | null
          progress_percentage: number | null
          stripe_session_id: string | null
          stripe_subscription_id: string | null
          subscription_end_date: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cohort_id: string
          company_id?: string | null
          created_at?: string | null
          current_stage?: string | null
          demo_day_slot?: string | null
          equity_given?: number | null
          external_company_industry?: string | null
          external_company_logo?: string | null
          external_company_name?: string | null
          external_company_website?: string | null
          funding_received?: number | null
          graduation_date?: string | null
          graduation_year?: number | null
          id?: string
          is_manual_entry?: boolean | null
          joined_at?: string | null
          notes?: string | null
          payment_completed_at?: string | null
          payment_status?: string | null
          progress_percentage?: number | null
          stripe_session_id?: string | null
          stripe_subscription_id?: string | null
          subscription_end_date?: string | null
          updated_at?: string | null
        }
        Update: {
          cohort_id?: string
          company_id?: string | null
          created_at?: string | null
          current_stage?: string | null
          demo_day_slot?: string | null
          equity_given?: number | null
          external_company_industry?: string | null
          external_company_logo?: string | null
          external_company_name?: string | null
          external_company_website?: string | null
          funding_received?: number | null
          graduation_date?: string | null
          graduation_year?: number | null
          id?: string
          is_manual_entry?: boolean | null
          joined_at?: string | null
          notes?: string | null
          payment_completed_at?: string | null
          payment_status?: string | null
          progress_percentage?: number | null
          stripe_session_id?: string | null
          stripe_subscription_id?: string | null
          subscription_end_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_startups_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "accelerator_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_startups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          ai_analysis: Json | null
          ai_summary_id: string | null
          announcement_posted_at: string | null
          city: string | null
          country: string | null
          created_at: string
          description: string | null
          founded_year: number | null
          funding_amount: number | null
          id: string
          industry: string | null
          is_minority_owned: boolean | null
          is_women_owned: boolean | null
          location: string | null
          logo_url: string | null
          looking_for: string[] | null
          name: string
          pitch_deck_url: string | null
          stage: Database["public"]["Enums"]["company_stage"] | null
          state: string | null
          tags: string[]
          team_size: number | null
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          ai_summary_id?: string | null
          announcement_posted_at?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          founded_year?: number | null
          funding_amount?: number | null
          id?: string
          industry?: string | null
          is_minority_owned?: boolean | null
          is_women_owned?: boolean | null
          location?: string | null
          logo_url?: string | null
          looking_for?: string[] | null
          name: string
          pitch_deck_url?: string | null
          stage?: Database["public"]["Enums"]["company_stage"] | null
          state?: string | null
          tags?: string[]
          team_size?: number | null
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          ai_analysis?: Json | null
          ai_summary_id?: string | null
          announcement_posted_at?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          founded_year?: number | null
          funding_amount?: number | null
          id?: string
          industry?: string | null
          is_minority_owned?: boolean | null
          is_women_owned?: boolean | null
          location?: string | null
          logo_url?: string | null
          looking_for?: string[] | null
          name?: string
          pitch_deck_url?: string | null
          stage?: Database["public"]["Enums"]["company_stage"] | null
          state?: string | null
          tags?: string[]
          team_size?: number | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_ai_summary_id_fkey"
            columns: ["ai_summary_id"]
            isOneToOne: false
            referencedRelation: "ai_summaries"
            referencedColumns: ["id"]
          },
        ]
      }
      company_deck_analysis: {
        Row: {
          analyzed_at: string | null
          company_id: string
          deck_text: string | null
          deck_url: string | null
          error: string | null
          signals: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string | null
          company_id: string
          deck_text?: string | null
          deck_url?: string | null
          error?: string | null
          signals?: NonNullable<Json>
          status?: string
        }
        Update: {
          analyzed_at?: string | null
          company_id?: string
          deck_text?: string | null
          deck_url?: string | null
          error?: string | null
          signals?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_deck_analysis_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_investor_qa: {
        Row: {
          answer: string
          company_id: string
          created_at: string
          id: string
          question_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: string
          company_id: string
          created_at?: string
          id?: string
          question_key: string
          updated_at?: string
        }
        Update: {
          answer?: string
          company_id?: string
          created_at?: string
          id?: string
          question_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_investor_qa_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          id: string
          message: string | null
          requested_at: string
          responded_at: string | null
          responded_by: string | null
          seniority: string
          status: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          message?: string | null
          requested_at?: string
          responded_at?: string | null
          responded_by?: string | null
          seniority?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          message?: string | null
          requested_at?: string
          responded_at?: string | null
          responded_by?: string | null
          seniority?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_valuations: {
        Row: {
          company_id: string
          created_at: string | null
          created_by: string | null
          id: string
          notes: string | null
          round_name: string | null
          source: string
          updated_at: string | null
          valuation_amount: number
          valuation_date: string
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          notes?: string | null
          round_name?: string | null
          source?: string
          updated_at?: string | null
          valuation_amount: number
          valuation_date: string
          verified?: boolean | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          notes?: string | null
          round_name?: string | null
          source?: string
          updated_at?: string | null
          valuation_amount?: number
          valuation_date?: string
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "company_valuations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      content_flags: {
        Row: {
          content_id: string
          content_type: string
          created_at: string | null
          details: string | null
          id: string
          reason: string
          reporter_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string | null
          details?: string | null
          id?: string
          reason: string
          reporter_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string | null
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string | null
          id: string
          last_message_at: string | null
          last_message_content: string | null
          user1_id: string
          user2_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          last_message_content?: string | null
          user1_id: string
          user2_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          last_message_content?: string | null
          user1_id?: string
          user2_id?: string
        }
        Relationships: []
      }
      corporate_partners: {
        Row: {
          company_name: string
          company_size: string | null
          company_website: string | null
          contact_email: string
          contact_name: string
          contact_phone: string | null
          created_at: string
          id: string
          is_featured: boolean | null
          logo_url: string | null
          message: string | null
          notes: string | null
          partnership_interests: string[] | null
          partnership_type: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          company_size?: string | null
          company_website?: string | null
          contact_email: string
          contact_name: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_featured?: boolean | null
          logo_url?: string | null
          message?: string | null
          notes?: string | null
          partnership_interests?: string[] | null
          partnership_type: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          company_name?: string
          company_size?: string | null
          company_website?: string | null
          contact_email?: string
          contact_name?: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_featured?: boolean | null
          logo_url?: string | null
          message?: string | null
          notes?: string | null
          partnership_interests?: string[] | null
          partnership_type?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      course_completions: {
        Row: {
          completed_at: string | null
          course_id: string
          created_at: string | null
          id: string
          points_earned: number | null
          user_id: string
          watch_time_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          created_at?: string | null
          id?: string
          points_earned?: number | null
          user_id: string
          watch_time_minutes?: number | null
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          created_at?: string | null
          id?: string
          points_earned?: number | null
          user_id?: string
          watch_time_minutes?: number | null
        }
        Relationships: []
      }
      course_enrollments: {
        Row: {
          certificate_issued: boolean | null
          completed_at: string | null
          course_id: string
          created_at: string | null
          enrolled_at: string | null
          id: string
          last_accessed_at: string | null
          progress_percentage: number | null
          student_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          certificate_issued?: boolean | null
          completed_at?: string | null
          course_id: string
          created_at?: string | null
          enrolled_at?: string | null
          id?: string
          last_accessed_at?: string | null
          progress_percentage?: number | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          certificate_issued?: boolean | null
          completed_at?: string | null
          course_id?: string
          created_at?: string | null
          enrolled_at?: string | null
          id?: string
          last_accessed_at?: string | null
          progress_percentage?: number | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          content: string | null
          course_id: string
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          order_index: number
          resources: Json | null
          title: string
          updated_at: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          course_id: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          order_index: number
          resources?: Json | null
          title: string
          updated_at?: string | null
          video_url?: string | null
        }
        Update: {
          content?: string | null
          course_id?: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          order_index?: number
          resources?: Json | null
          title?: string
          updated_at?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_reviews: {
        Row: {
          course_id: string
          created_at: string | null
          id: string
          rating: number | null
          review_text: string | null
          student_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string | null
          id?: string
          rating?: number | null
          review_text?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string | null
          id?: string
          rating?: number | null
          review_text?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string
          created_at: string | null
          description: string
          difficulty: string | null
          duration_hours: number | null
          id: string
          instructor_id: string | null
          instructor_name: string | null
          is_published: boolean | null
          price: number | null
          rating: number | null
          thumbnail_url: string | null
          title: string
          total_students: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          description: string
          difficulty?: string | null
          duration_hours?: number | null
          id?: string
          instructor_id?: string | null
          instructor_name?: string | null
          is_published?: boolean | null
          price?: number | null
          rating?: number | null
          thumbnail_url?: string | null
          title: string
          total_students?: number | null
          updated_at?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string
          difficulty?: string | null
          duration_hours?: number | null
          id?: string
          instructor_id?: string | null
          instructor_name?: string | null
          is_published?: boolean | null
          price?: number | null
          rating?: number | null
          thumbnail_url?: string | null
          title?: string
          total_students?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      crm_cards: {
        Row: {
          company_name: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          deal_value: number | null
          description: string | null
          due_date: string | null
          id: string
          image_url: string | null
          metadata: Json | null
          notes: string | null
          position: number
          priority: string | null
          stage_id: string
          status: string | null
          tags: string[] | null
          tasks: Json | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          deal_value?: number | null
          description?: string | null
          due_date?: string | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          notes?: string | null
          position?: number
          priority?: string | null
          stage_id: string
          status?: string | null
          tags?: string[] | null
          tasks?: Json | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_name?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          deal_value?: number | null
          description?: string | null
          due_date?: string | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          notes?: string | null
          position?: number
          priority?: string | null
          stage_id?: string
          status?: string | null
          tags?: string[] | null
          tasks?: Json | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_cards_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_pipelines: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_stages: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          pipeline_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          pipeline_id: string
          position?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          pipeline_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      data_room_access: {
        Row: {
          email: string
          granted_at: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          granted_at?: string
          note?: string | null
        }
        Update: {
          email?: string
          granted_at?: string
          note?: string | null
        }
        Relationships: []
      }
      data_room_documents: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          external_url: string | null
          file_path: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          external_url?: string | null
          file_path?: string | null
          id?: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          external_url?: string | null
          file_path?: string | null
          id?: string
          title?: string
        }
        Relationships: []
      }
      data_room_links: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          label: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          label?: string | null
          token: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          label?: string | null
          token?: string
        }
        Relationships: []
      }
      directory_investors: {
        Row: {
          accepting_investments: boolean | null
          average_investment: number | null
          city: string | null
          created_at: string
          fund_size: number | null
          fund_style: string | null
          id: string
          investment_strategy: string | null
          ir_email: string | null
          ir_name: string | null
          ir_phone: string | null
          manager: string | null
          name: string
          source: string
          state: string | null
          updated_at: string
          vintage_year: number | null
        }
        ComputedFields: never
        Insert: {
          accepting_investments?: boolean | null
          average_investment?: number | null
          city?: string | null
          created_at?: string
          fund_size?: number | null
          fund_style?: string | null
          id?: string
          investment_strategy?: string | null
          ir_email?: string | null
          ir_name?: string | null
          ir_phone?: string | null
          manager?: string | null
          name: string
          source?: string
          state?: string | null
          updated_at?: string
          vintage_year?: number | null
        }
        Update: {
          accepting_investments?: boolean | null
          average_investment?: number | null
          city?: string | null
          created_at?: string
          fund_size?: number | null
          fund_style?: string | null
          id?: string
          investment_strategy?: string | null
          ir_email?: string | null
          ir_name?: string | null
          ir_phone?: string | null
          manager?: string | null
          name?: string
          source?: string
          state?: string | null
          updated_at?: string
          vintage_year?: number | null
        }
        Relationships: []
      }
      dj_recordings: {
        Row: {
          created_at: string
          duration_seconds: number | null
          file_size: number | null
          file_url: string | null
          id: string
          recording_type: string
          storage_path: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          recording_type?: string
          storage_path?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          recording_type?: string
          storage_path?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      document_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          position: Json | null
          project_id: string
          thread_id: string | null
          updated_at: string
          user_avatar: string | null
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          position?: Json | null
          project_id: string
          thread_id?: string | null
          updated_at?: string
          user_avatar?: string | null
          user_id?: string | null
          user_name: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          position?: Json | null
          project_id?: string
          thread_id?: string | null
          updated_at?: string
          user_avatar?: string | null
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_comments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "lightpaper_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      document_cursors: {
        Row: {
          id: string
          last_active: string
          position: NonNullable<Json>
          project_id: string
          user_avatar: string | null
          user_color: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_active?: string
          position: NonNullable<Json>
          project_id: string
          user_avatar?: string | null
          user_color: string
          user_id?: string | null
          user_name: string
        }
        Update: {
          id?: string
          last_active?: string
          position?: NonNullable<Json>
          project_id?: string
          user_avatar?: string | null
          user_color?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_cursors_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "lightpaper_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      document_versions: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          is_temporary: boolean
          project_id: string | null
          session_id: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          id?: string
          is_temporary?: boolean
          project_id?: string | null
          session_id: string
          user_id: string
          version_number: number
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          is_temporary?: boolean
          project_id?: string | null
          session_id?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "lightpaper_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      email_campaign_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          error_sample: string | null
          failed_count: number
          id: string
          kind: string
          recipient_count: number
          segment: string
          sent_count: number
          status: string
          subject: string
          suppressed_count: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error_sample?: string | null
          failed_count?: number
          id?: string
          kind?: string
          recipient_count?: number
          segment?: string
          sent_count?: number
          status?: string
          subject: string
          suppressed_count?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error_sample?: string | null
          failed_count?: number
          id?: string
          kind?: string
          recipient_count?: number
          segment?: string
          sent_count?: number
          status?: string
          subject?: string
          suppressed_count?: number
        }
        Relationships: []
      }
      email_campaign_recipients: {
        Row: {
          campaign_id: string
          created_at: string
          email: string
          error: string | null
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          email: string
          error?: string | null
          id?: string
          status: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          email?: string
          error?: string | null
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "email_campaign_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      email_unsubscribes: {
        Row: {
          created_at: string
          email: string
          reason: string | null
          source: string | null
          unsubscribed_at: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          reason?: string | null
          source?: string | null
          unsubscribed_at?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          reason?: string | null
          source?: string | null
          unsubscribed_at?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      endorsements: {
        Row: {
          comment: string | null
          created_at: string
          endorser_id: string
          id: string
          mentor_id: string
          skill: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          endorser_id: string
          id?: string
          mentor_id: string
          skill: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          endorser_id?: string
          id?: string
          mentor_id?: string
          skill?: string
        }
        Relationships: []
      }
      event_attendees: {
        Row: {
          created_at: string | null
          event_id: string
          id: string
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_id: string
          id?: string
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          event_id?: string
          id?: string
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_external_registrations: {
        Row: {
          company: string | null
          created_at: string
          email: string
          event_id: string
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          event_id: string
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          event_id?: string
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_external_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_invites: {
        Row: {
          created_at: string | null
          event_id: string
          id: string
          invitee_id: string
          inviter_id: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_id: string
          id?: string
          invitee_id: string
          inviter_id: string
          status?: string | null
        }
        Update: {
          created_at?: string | null
          event_id?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_invites_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_linkedin_sync: {
        Row: {
          created_at: string
          direction: string
          error_message: string | null
          event_id: string | null
          id: string
          linkedin_event_urn: string | null
          linkedin_post_id: string | null
          post_text: string | null
          posted_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direction: string
          error_message?: string | null
          event_id?: string | null
          id?: string
          linkedin_event_urn?: string | null
          linkedin_post_id?: string | null
          post_text?: string | null
          posted_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          error_message?: string | null
          event_id?: string | null
          id?: string
          linkedin_event_urn?: string | null
          linkedin_post_id?: string | null
          post_text?: string | null
          posted_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_linkedin_sync_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_payments: {
        Row: {
          amount_cents: number
          completed_at: string | null
          created_at: string
          event_id: string
          id: string
          payment_status: string
          platform_fee_cents: number
          stripe_session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          completed_at?: string | null
          created_at?: string
          event_id: string
          id?: string
          payment_status?: string
          platform_fee_cents?: number
          stripe_session_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          completed_at?: string | null
          created_at?: string
          event_id?: string
          id?: string
          payment_status?: string
          platform_fee_cents?: number
          stripe_session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_payments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_sync_settings: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          inbound_enabled: boolean
          min_hours_between_posts: number
          outbound_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          inbound_enabled?: boolean
          min_hours_between_posts?: number
          outbound_enabled?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          inbound_enabled?: boolean
          min_hours_between_posts?: number
          outbound_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          banner_url: string | null
          category: string | null
          city: string | null
          country: string | null
          created_at: string | null
          description: string | null
          end_date: string
          external_id: string | null
          external_registration_url: string | null
          external_source: string | null
          external_url: string | null
          host_id: string | null
          id: string
          is_paid: boolean
          is_public: boolean | null
          is_virtual: boolean | null
          latitude: number | null
          location: string | null
          longitude: number | null
          max_attendees: number | null
          meeting_room_url: string | null
          organizer_id: string
          start_date: string
          ticket_price_cents: number
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          category?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          description?: string | null
          end_date: string
          external_id?: string | null
          external_registration_url?: string | null
          external_source?: string | null
          external_url?: string | null
          host_id?: string | null
          id?: string
          is_paid?: boolean
          is_public?: boolean | null
          is_virtual?: boolean | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          max_attendees?: number | null
          meeting_room_url?: string | null
          organizer_id: string
          start_date: string
          ticket_price_cents?: number
          title: string
          updated_at?: string | null
        }
        Update: {
          banner_url?: string | null
          category?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          description?: string | null
          end_date?: string
          external_id?: string | null
          external_registration_url?: string | null
          external_source?: string | null
          external_url?: string | null
          host_id?: string | null
          id?: string
          is_paid?: boolean
          is_public?: boolean | null
          is_virtual?: boolean | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          max_attendees?: number | null
          meeting_room_url?: string | null
          organizer_id?: string
          start_date?: string
          ticket_price_cents?: number
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      feed_posts: {
        Row: {
          ai_summary_id: string | null
          bookmarks_count: number | null
          cohort_data: Json | null
          comments_count: number | null
          content: string
          created_at: string
          id: string
          internship_data: Json | null
          likes_count: number | null
          media_urls: string[] | null
          post_type: Database["public"]["Enums"]["post_type"]
          room_data: Json | null
          sentiment_label: string | null
          sentiment_score: number | null
          shared_post_id: string | null
          shares_count: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_summary_id?: string | null
          bookmarks_count?: number | null
          cohort_data?: Json | null
          comments_count?: number | null
          content: string
          created_at?: string
          id?: string
          internship_data?: Json | null
          likes_count?: number | null
          media_urls?: string[] | null
          post_type?: Database["public"]["Enums"]["post_type"]
          room_data?: Json | null
          sentiment_label?: string | null
          sentiment_score?: number | null
          shared_post_id?: string | null
          shares_count?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_summary_id?: string | null
          bookmarks_count?: number | null
          cohort_data?: Json | null
          comments_count?: number | null
          content?: string
          created_at?: string
          id?: string
          internship_data?: Json | null
          likes_count?: number | null
          media_urls?: string[] | null
          post_type?: Database["public"]["Enums"]["post_type"]
          room_data?: Json | null
          sentiment_label?: string | null
          sentiment_score?: number | null
          shared_post_id?: string | null
          shares_count?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_ai_summary_id_fkey"
            columns: ["ai_summary_id"]
            isOneToOne: false
            referencedRelation: "ai_summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_posts_shared_post_id_fkey"
            columns: ["shared_post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      flight_pass_requests: {
        Row: {
          admin_notes: string | null
          created_at: string
          frontier_account_email: string | null
          frontier_username: string | null
          id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          frontier_account_email?: string | null
          frontier_username?: string | null
          id?: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          frontier_account_email?: string | null
          frontier_username?: string | null
          id?: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flow_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: Json | null
          role: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flow_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "flow_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      flow_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          pinned: boolean
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flow_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "flow_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      flow_sessions: {
        Row: {
          constraints: string | null
          created_at: string
          domain: string | null
          id: string
          idea: string | null
          region: string | null
          result: Json | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          constraints?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          idea?: string | null
          region?: string | null
          result?: Json | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          constraints?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          idea?: string | null
          region?: string | null
          result?: Json | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string | null
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string | null
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      genius_ai_chat_logs: {
        Row: {
          created_at: string
          id: string
          is_pinned: boolean | null
          messages: NonNullable<Json>
          title: string
          tool_used: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_pinned?: boolean | null
          messages?: NonNullable<Json>
          title?: string
          tool_used?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_pinned?: boolean | null
          messages?: NonNullable<Json>
          title?: string
          tool_used?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      genius_ai_memory: {
        Row: {
          category: string | null
          content: string
          created_at: string
          id: string
          source: string | null
          tags: string[] | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content: string
          created_at?: string
          id?: string
          source?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string
          id?: string
          source?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      genius_ai_plans: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      genius_ai_usage: {
        Row: {
          created_at: string
          id: string
          input_tokens: number
          output_tokens: number
          period_start: string
          turns_used: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          period_start?: string
          turns_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          period_start?: string
          turns_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      grant_matches: {
        Row: {
          company_id: string
          computed_at: string
          eligible: boolean
          id: string
          missing: NonNullable<Json>
          notified_at: string | null
          reasons: NonNullable<Json>
          resource_id: string
          score: number
          status: string
          unlocked: boolean
          unlocked_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          computed_at?: string
          eligible?: boolean
          id?: string
          missing?: NonNullable<Json>
          notified_at?: string | null
          reasons?: NonNullable<Json>
          resource_id: string
          score?: number
          status?: string
          unlocked?: boolean
          unlocked_at?: string | null
        }
        Update: {
          company_id?: string
          computed_at?: string
          eligible?: boolean
          id?: string
          missing?: NonNullable<Json>
          notified_at?: string | null
          reasons?: NonNullable<Json>
          resource_id?: string
          score?: number
          status?: string
          unlocked?: boolean
          unlocked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grant_matches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grant_matches_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      home_layout: {
        Row: {
          hidden_sections: NonNullable<Json>
          id: string
          section_order: NonNullable<Json>
          section_styles: NonNullable<Json>
          text_overrides: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          hidden_sections?: NonNullable<Json>
          id?: string
          section_order?: NonNullable<Json>
          section_styles?: NonNullable<Json>
          text_overrides?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          hidden_sections?: NonNullable<Json>
          id?: string
          section_order?: NonNullable<Json>
          section_styles?: NonNullable<Json>
          text_overrides?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      hot_deals_agenda: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          sort_order: number
          time_slot: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          sort_order?: number
          time_slot: string
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          sort_order?: number
          time_slot?: string
          title?: string
        }
        Relationships: []
      }
      hot_deals_chat: {
        Row: {
          created_at: string | null
          id: string
          message: string
          sender_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          sender_name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          sender_name?: string
        }
        Relationships: []
      }
      hot_deals_donations: {
        Row: {
          amount_cents: number
          created_at: string | null
          donor_email: string | null
          donor_name: string
          id: string
          net_amount_cents: number
          platform_fee_cents: number
          startup_id: string
          status: string
          stripe_session_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string | null
          donor_email?: string | null
          donor_name: string
          id?: string
          net_amount_cents: number
          platform_fee_cents: number
          startup_id: string
          status?: string
          stripe_session_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string | null
          donor_email?: string | null
          donor_name?: string
          id?: string
          net_amount_cents?: number
          platform_fee_cents?: number
          startup_id?: string
          status?: string
          stripe_session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hot_deals_donations_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "hot_deals_invited_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      hot_deals_event_feedback: {
        Row: {
          category: string
          comment: string | null
          created_at: string
          id: string
          rating: number
          session_token: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          session_token: string
        }
        Update: {
          category?: string
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          session_token?: string
        }
        Relationships: []
      }
      hot_deals_invited_startups: {
        Row: {
          company_name: string
          confirmed: boolean
          contact_email: string | null
          created_at: string
          description: string | null
          id: string
          invitation_sent: boolean | null
          invitation_token: string | null
          invited_at: string
          logo_url: string | null
          pitch_deck_url: string | null
          pitch_title: string | null
          stripe_connect_account_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          confirmed?: boolean
          contact_email?: string | null
          created_at?: string
          description?: string | null
          id?: string
          invitation_sent?: boolean | null
          invitation_token?: string | null
          invited_at?: string
          logo_url?: string | null
          pitch_deck_url?: string | null
          pitch_title?: string | null
          stripe_connect_account_id?: string | null
          user_id?: string | null
        }
        Update: {
          company_name?: string
          confirmed?: boolean
          contact_email?: string | null
          created_at?: string
          description?: string | null
          id?: string
          invitation_sent?: boolean | null
          invitation_token?: string | null
          invited_at?: string
          logo_url?: string | null
          pitch_deck_url?: string | null
          pitch_title?: string | null
          stripe_connect_account_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      hot_deals_votes: {
        Row: {
          created_at: string
          id: string
          rating: number
          startup_id: string
          vote_code: string | null
          voter_email: string | null
          voter_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rating: number
          startup_id: string
          vote_code?: string | null
          voter_email?: string | null
          voter_name: string
        }
        Update: {
          created_at?: string
          id?: string
          rating?: number
          startup_id?: string
          vote_code?: string | null
          voter_email?: string | null
          voter_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "hot_deals_votes_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "hot_deals_invited_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      hot_deals_winner: {
        Row: {
          announced_at: string
          id: string
          startup_id: string
        }
        ComputedFields: never
        Insert: {
          announced_at?: string
          id?: string
          startup_id: string
        }
        Update: {
          announced_at?: string
          id?: string
          startup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hot_deals_winner_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "hot_deals_invited_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      hot_deals_winner_bonus_access: {
        Row: {
          active: boolean
          created_at: string
          expires_at: string
          granted_at: string
          id: string
          perk_type: string
          user_id: string
          winner_code_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          expires_at?: string
          granted_at?: string
          id?: string
          perk_type?: string
          user_id: string
          winner_code_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          expires_at?: string
          granted_at?: string
          id?: string
          perk_type?: string
          user_id?: string
          winner_code_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hot_deals_winner_bonus_access_winner_code_id_fkey"
            columns: ["winner_code_id"]
            isOneToOne: false
            referencedRelation: "hot_deals_winner_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      hot_deals_winner_codes: {
        Row: {
          bonus_access_expires_at: string | null
          company_name: string | null
          created_at: string
          id: string
          includes_earth_intelligence: boolean
          promo_code: string
          recipient_email: string | null
          recipient_name: string | null
          redeemed: boolean
          redeemed_at: string | null
          redeemed_by_user_id: string | null
          startup_id: string
          stripe_coupon_id: string | null
          stripe_promotion_code_id: string | null
          tier: string
          total_bundle_value_cents: number
          updated_at: string
          winner_id: string | null
          yearly_value_cents: number
        }
        ComputedFields: never
        Insert: {
          bonus_access_expires_at?: string | null
          company_name?: string | null
          created_at?: string
          id?: string
          includes_earth_intelligence?: boolean
          promo_code: string
          recipient_email?: string | null
          recipient_name?: string | null
          redeemed?: boolean
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          startup_id: string
          stripe_coupon_id?: string | null
          stripe_promotion_code_id?: string | null
          tier?: string
          total_bundle_value_cents?: number
          updated_at?: string
          winner_id?: string | null
          yearly_value_cents?: number
        }
        Update: {
          bonus_access_expires_at?: string | null
          company_name?: string | null
          created_at?: string
          id?: string
          includes_earth_intelligence?: boolean
          promo_code?: string
          recipient_email?: string | null
          recipient_name?: string | null
          redeemed?: boolean
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          startup_id?: string
          stripe_coupon_id?: string | null
          stripe_promotion_code_id?: string | null
          tier?: string
          total_bundle_value_cents?: number
          updated_at?: string
          winner_id?: string | null
          yearly_value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "hot_deals_winner_codes_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "hot_deals_winner"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_applications: {
        Row: {
          admin_notes: string | null
          city: string
          country: string
          created_at: string
          digital_signature: string
          ecosystem_strength: string
          email: string
          estimated_startups: string
          full_name: string
          global_framework_readiness: string
          greatest_strength: string
          id: string
          launch_timeline: string
          leadership_style: string
          linkedin_url: string
          long_term_ambition: string
          onboarding_timeline: string
          phone: string
          primary_motivation: string
          primary_role: string
          stakeholders: string[] | null
          status: string
          team_status: string
          three_year_commitment: string
          updated_at: string
          years_experience: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          city: string
          country: string
          created_at?: string
          digital_signature: string
          ecosystem_strength: string
          email: string
          estimated_startups: string
          full_name: string
          global_framework_readiness: string
          greatest_strength: string
          id?: string
          launch_timeline: string
          leadership_style: string
          linkedin_url: string
          long_term_ambition: string
          onboarding_timeline: string
          phone: string
          primary_motivation: string
          primary_role: string
          stakeholders?: string[] | null
          status?: string
          team_status: string
          three_year_commitment: string
          updated_at?: string
          years_experience: string
        }
        Update: {
          admin_notes?: string | null
          city?: string
          country?: string
          created_at?: string
          digital_signature?: string
          ecosystem_strength?: string
          email?: string
          estimated_startups?: string
          full_name?: string
          global_framework_readiness?: string
          greatest_strength?: string
          id?: string
          launch_timeline?: string
          leadership_style?: string
          linkedin_url?: string
          long_term_ambition?: string
          onboarding_timeline?: string
          phone?: string
          primary_motivation?: string
          primary_role?: string
          stakeholders?: string[] | null
          status?: string
          team_status?: string
          three_year_commitment?: string
          updated_at?: string
          years_experience?: string
        }
        Relationships: []
      }
      hub_bookings: {
        Row: {
          admin_notes: string | null
          created_at: string
          currency: string | null
          from_datetime: string
          id: string
          notes: string | null
          payment_intent_id: string | null
          price: number | null
          provider: string
          provider_booking_id: string | null
          status: string
          subscription_tier: string | null
          to_datetime: string
          updated_at: string
          user_id: string
          venue_id: string
          venue_name: string
          workspace_type: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          currency?: string | null
          from_datetime: string
          id?: string
          notes?: string | null
          payment_intent_id?: string | null
          price?: number | null
          provider?: string
          provider_booking_id?: string | null
          status?: string
          subscription_tier?: string | null
          to_datetime: string
          updated_at?: string
          user_id: string
          venue_id: string
          venue_name: string
          workspace_type: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          currency?: string | null
          from_datetime?: string
          id?: string
          notes?: string | null
          payment_intent_id?: string | null
          price?: number | null
          provider?: string
          provider_booking_id?: string | null
          status?: string
          subscription_tier?: string | null
          to_datetime?: string
          updated_at?: string
          user_id?: string
          venue_id?: string
          venue_name?: string
          workspace_type?: string
        }
        Relationships: []
      }
      hub_venues_cache: {
        Row: {
          address: string | null
          amenities: string[] | null
          cached_at: string
          city: string
          country: string
          created_at: string
          daily_rate_max: number | null
          daily_rate_min: number | null
          external_venue_id: string | null
          hourly_rate_max: number | null
          hourly_rate_min: number | null
          id: string
          image_url: string | null
          is_hotel: boolean
          is_professional: boolean
          latitude: number | null
          longitude: number | null
          name: string
          rating: number | null
          workspace_types: string[] | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          amenities?: string[] | null
          cached_at?: string
          city: string
          country: string
          created_at?: string
          daily_rate_max?: number | null
          daily_rate_min?: number | null
          external_venue_id?: string | null
          hourly_rate_max?: number | null
          hourly_rate_min?: number | null
          id?: string
          image_url?: string | null
          is_hotel?: boolean
          is_professional?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          rating?: number | null
          workspace_types?: string[] | null
        }
        Update: {
          address?: string | null
          amenities?: string[] | null
          cached_at?: string
          city?: string
          country?: string
          created_at?: string
          daily_rate_max?: number | null
          daily_rate_min?: number | null
          external_venue_id?: string | null
          hourly_rate_max?: number | null
          hourly_rate_min?: number | null
          id?: string
          image_url?: string | null
          is_hotel?: boolean
          is_professional?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          rating?: number | null
          workspace_types?: string[] | null
        }
        Relationships: []
      }
      image_generation_usage: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          prompt: string
          style_preset: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          prompt: string
          style_preset?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          prompt?: string
          style_preset?: string | null
          user_id?: string
        }
        Relationships: []
      }
      integration_oauth_states: {
        Row: {
          created_at: string
          pkce_verifier: string | null
          provider_id: string
          redirect_to: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          pkce_verifier?: string | null
          provider_id: string
          redirect_to?: string | null
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          pkce_verifier?: string | null
          provider_id?: string
          redirect_to?: string | null
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_oauth_states_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "integration_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_providers: {
        Row: {
          auth_type: string
          created_at: string
          default_scopes: string[]
          docs_url: string | null
          enabled: boolean
          icon_url: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_type: string
          created_at?: string
          default_scopes?: string[]
          docs_url?: string | null
          enabled?: boolean
          icon_url?: string | null
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          auth_type?: string
          created_at?: string
          default_scopes?: string[]
          docs_url?: string | null
          enabled?: boolean
          icon_url?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      intern_invitations: {
        Row: {
          activated_at: string | null
          company: string | null
          created_at: string
          email: string
          expires_at: string
          full_name: string | null
          id: string
          invite_token: string
          invited_by: string | null
          program: string | null
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          company?: string | null
          created_at?: string
          email: string
          expires_at?: string
          full_name?: string | null
          id?: string
          invite_token?: string
          invited_by?: string | null
          program?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          company?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          full_name?: string | null
          id?: string
          invite_token?: string
          invited_by?: string | null
          program?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      internship_applications: {
        Row: {
          cover_letter: string | null
          created_at: string | null
          id: string
          internship_id: string
          resume_url: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          internship_id: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          internship_id?: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "internship_applications_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
        ]
      }
      internship_tasks: {
        Row: {
          created_at: string | null
          description: string | null
          due_date: string | null
          estimated_hours: number | null
          id: string
          internship_id: string
          position: number | null
          priority: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          id?: string
          internship_id: string
          position?: number | null
          priority?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          id?: string
          internship_id?: string
          position?: number | null
          priority?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "internship_tasks_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
        ]
      }
      internships: {
        Row: {
          applications_count: number | null
          company_id: string
          compensation: string | null
          created_at: string | null
          description: string
          duration: string | null
          id: string
          location: string | null
          requirements: string[] | null
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applications_count?: number | null
          company_id: string
          compensation?: string | null
          created_at?: string | null
          description: string
          duration?: string | null
          id?: string
          location?: string | null
          requirements?: string[] | null
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          applications_count?: number | null
          company_id?: string
          compensation?: string | null
          created_at?: string | null
          description?: string
          duration?: string | null
          id?: string
          location?: string | null
          requirements?: string[] | null
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "internships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      investment_interests: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          interest_type: string | null
          investor_id: string
          notes: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          interest_type?: string | null
          investor_id: string
          notes?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          interest_type?: string | null
          investor_id?: string
          notes?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "investment_interests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      investments: {
        Row: {
          amount: number
          company_id: string | null
          created_at: string | null
          current_value: number | null
          equity_percentage: number | null
          external_company_industry: string | null
          external_company_name: string | null
          external_company_website: string | null
          id: string
          investment_date: string | null
          investment_round: string | null
          investor_id: string
          notes: string | null
          source: string | null
          status: string | null
          updated_at: string | null
          valuation_at_investment: number | null
          verification_data: Json | null
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          company_id?: string | null
          created_at?: string | null
          current_value?: number | null
          equity_percentage?: number | null
          external_company_industry?: string | null
          external_company_name?: string | null
          external_company_website?: string | null
          id?: string
          investment_date?: string | null
          investment_round?: string | null
          investor_id: string
          notes?: string | null
          source?: string | null
          status?: string | null
          updated_at?: string | null
          valuation_at_investment?: number | null
          verification_data?: Json | null
          verified?: boolean | null
        }
        Update: {
          amount?: number
          company_id?: string | null
          created_at?: string | null
          current_value?: number | null
          equity_percentage?: number | null
          external_company_industry?: string | null
          external_company_name?: string | null
          external_company_website?: string | null
          id?: string
          investment_date?: string | null
          investment_round?: string | null
          investor_id?: string
          notes?: string | null
          source?: string | null
          status?: string | null
          updated_at?: string | null
          valuation_at_investment?: number | null
          verification_data?: Json | null
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "investments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_availability: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          investor_id: string
          is_available: boolean | null
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          investor_id: string
          is_available?: boolean | null
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          investor_id?: string
          is_available?: boolean | null
          start_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      investor_profiles: {
        Row: {
          created_at: string | null
          focus_industries: string[] | null
          id: string
          investment_range_max: number | null
          investment_range_min: number | null
          portfolio_size: number | null
          preferred_industries: string[] | null
          preferred_stages: string[] | null
          total_invested: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          focus_industries?: string[] | null
          id?: string
          investment_range_max?: number | null
          investment_range_min?: number | null
          portfolio_size?: number | null
          preferred_industries?: string[] | null
          preferred_stages?: string[] | null
          total_invested?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          focus_industries?: string[] | null
          id?: string
          investment_range_max?: number | null
          investment_range_min?: number | null
          portfolio_size?: number | null
          preferred_industries?: string[] | null
          preferred_stages?: string[] | null
          total_invested?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          cover_letter: string | null
          created_at: string | null
          id: string
          job_id: string
          resume_url: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          job_id: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          job_id?: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_tasks: {
        Row: {
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          job_id: string
          order_index: number | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          job_id: string
          order_index?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          job_id?: string
          order_index?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_tasks_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          applications_count: number | null
          benefits: string[] | null
          category: Database["public"]["Enums"]["job_category"] | null
          company_id: string
          compensation_type: string
          created_at: string | null
          description: string
          duration: string | null
          experience_level: string | null
          external_application_url: string | null
          hourly_rate: number | null
          id: string
          is_task_based: boolean | null
          job_type: string | null
          location: string | null
          requirements: string[] | null
          responsibilities: string[] | null
          salary_range_max: number | null
          salary_range_min: number | null
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applications_count?: number | null
          benefits?: string[] | null
          category?: Database["public"]["Enums"]["job_category"] | null
          company_id: string
          compensation_type?: string
          created_at?: string | null
          description: string
          duration?: string | null
          experience_level?: string | null
          external_application_url?: string | null
          hourly_rate?: number | null
          id?: string
          is_task_based?: boolean | null
          job_type?: string | null
          location?: string | null
          requirements?: string[] | null
          responsibilities?: string[] | null
          salary_range_max?: number | null
          salary_range_min?: number | null
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          applications_count?: number | null
          benefits?: string[] | null
          category?: Database["public"]["Enums"]["job_category"] | null
          company_id?: string
          compensation_type?: string
          created_at?: string | null
          description?: string
          duration?: string | null
          experience_level?: string | null
          external_application_url?: string | null
          hourly_rate?: number | null
          id?: string
          is_task_based?: boolean | null
          job_type?: string | null
          location?: string | null
          requirements?: string[] | null
          responsibilities?: string[] | null
          salary_range_max?: number | null
          salary_range_min?: number | null
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_entries: {
        Row: {
          achievements_count: number | null
          courses_completed: number | null
          created_at: string
          id: string
          points: number
          rank: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievements_count?: number | null
          courses_completed?: number | null
          created_at?: string
          id?: string
          points?: number
          rank?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          achievements_count?: number | null
          courses_completed?: number | null
          created_at?: string
          id?: string
          points?: number
          rank?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      legacy_imported_startups: {
        Row: {
          assigned_evaluators: string | null
          cash_runway: string | null
          clients: string | null
          country: string | null
          created_at: string
          decks: string | null
          description: string | null
          differentiators: string | null
          facebook_url: string | null
          founded_text: string | null
          founders: NonNullable<Json>
          id: string
          import_error: string | null
          import_status: string
          imported_by: string | null
          interfaces: string | null
          legacy_id: string
          linked_company_id: string | null
          linkedin_url: string | null
          location: string | null
          markets: string[] | null
          milestone: string | null
          name: string
          pitch_deck_url: string | null
          rev_last_12_months: string | null
          rev_last_month: string | null
          revenue_model: string | null
          tagline: string | null
          total_funding: string | null
          twitter_url: string | null
          updated_at: string
          videos: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_evaluators?: string | null
          cash_runway?: string | null
          clients?: string | null
          country?: string | null
          created_at?: string
          decks?: string | null
          description?: string | null
          differentiators?: string | null
          facebook_url?: string | null
          founded_text?: string | null
          founders?: NonNullable<Json>
          id?: string
          import_error?: string | null
          import_status?: string
          imported_by?: string | null
          interfaces?: string | null
          legacy_id: string
          linked_company_id?: string | null
          linkedin_url?: string | null
          location?: string | null
          markets?: string[] | null
          milestone?: string | null
          name: string
          pitch_deck_url?: string | null
          rev_last_12_months?: string | null
          rev_last_month?: string | null
          revenue_model?: string | null
          tagline?: string | null
          total_funding?: string | null
          twitter_url?: string | null
          updated_at?: string
          videos?: string | null
          website?: string | null
        }
        Update: {
          assigned_evaluators?: string | null
          cash_runway?: string | null
          clients?: string | null
          country?: string | null
          created_at?: string
          decks?: string | null
          description?: string | null
          differentiators?: string | null
          facebook_url?: string | null
          founded_text?: string | null
          founders?: NonNullable<Json>
          id?: string
          import_error?: string | null
          import_status?: string
          imported_by?: string | null
          interfaces?: string | null
          legacy_id?: string
          linked_company_id?: string | null
          linkedin_url?: string | null
          location?: string | null
          markets?: string[] | null
          milestone?: string | null
          name?: string
          pitch_deck_url?: string | null
          rev_last_12_months?: string | null
          rev_last_month?: string | null
          revenue_model?: string | null
          tagline?: string | null
          total_funding?: string | null
          twitter_url?: string | null
          updated_at?: string
          videos?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legacy_imported_startups_linked_company_id_fkey"
            columns: ["linked_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_imported_users: {
        Row: {
          company_name: string | null
          created_at: string
          email: string
          first_name: string | null
          full_name: string | null
          id: string
          import_error: string | null
          import_status: string
          invited_at: string | null
          last_name: string | null
          legacy_account_id: string | null
          legacy_approved: boolean | null
          legacy_role: string | null
          legacy_signup_date: string | null
          legacy_verified: boolean | null
          linked_user_id: string | null
          mapped_role: Database["public"]["Enums"]["app_role"]
          source_file: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          full_name?: string | null
          id?: string
          import_error?: string | null
          import_status?: string
          invited_at?: string | null
          last_name?: string | null
          legacy_account_id?: string | null
          legacy_approved?: boolean | null
          legacy_role?: string | null
          legacy_signup_date?: string | null
          legacy_verified?: boolean | null
          linked_user_id?: string | null
          mapped_role?: Database["public"]["Enums"]["app_role"]
          source_file?: string | null
          updated_at?: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          full_name?: string | null
          id?: string
          import_error?: string | null
          import_status?: string
          invited_at?: string | null
          last_name?: string | null
          legacy_account_id?: string | null
          legacy_approved?: boolean | null
          legacy_role?: string | null
          legacy_signup_date?: string | null
          legacy_verified?: boolean | null
          linked_user_id?: string | null
          mapped_role?: Database["public"]["Enums"]["app_role"]
          source_file?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      lightpaper_activity: {
        Row: {
          action: string
          created_at: string | null
          id: string
          metadata: Json | null
          project_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          project_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          project_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lightpaper_activity_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "lightpaper_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lightpaper_projects: {
        Row: {
          content: NonNullable<Json>
          created_at: string | null
          id: string
          last_accessed_at: string | null
          project_type: Database["public"]["Enums"]["lightpaper_project_type"]
          search_vector: unknown
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          project_type: Database["public"]["Enums"]["lightpaper_project_type"]
          search_vector?: unknown
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          project_type?: Database["public"]["Enums"]["lightpaper_project_type"]
          search_vector?: unknown
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      lightpaper_share_links: {
        Row: {
          access_type: string
          created_at: string | null
          expires_at: string | null
          id: string
          password_hash: string | null
          project_id: string
          share_token: string
          updated_at: string | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          access_type: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          password_hash?: string | null
          project_id: string
          share_token: string
          updated_at?: string | null
          view_count?: number | null
        }
        Update: {
          access_type?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          password_hash?: string | null
          project_id?: string
          share_token?: string
          updated_at?: string | null
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lightpaper_share_links_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "lightpaper_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      linkedin_org_tokens: {
        Row: {
          access_token: string
          connected_by: string | null
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          org_name: string | null
          org_urn: string
          refresh_token: string | null
          scope: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          connected_by?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          org_name?: string | null
          org_urn: string
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          connected_by?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          org_name?: string | null
          org_urn?: string
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      linkedin_tokens: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string | null
          id: string
          linkedin_name: string | null
          linkedin_sub: string | null
          refresh_token: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at?: string | null
          id?: string
          linkedin_name?: string | null
          linkedin_sub?: string | null
          refresh_token?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          linkedin_name?: string | null
          linkedin_sub?: string | null
          refresh_token?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      live_broadcasts: {
        Row: {
          created_at: string
          egress_id: string | null
          id: string
          live_url: string | null
          owner_id: string
          platform: string
          platform_live_id: string | null
          room: string
          status: string
          stopped_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          egress_id?: string | null
          id?: string
          live_url?: string | null
          owner_id: string
          platform: string
          platform_live_id?: string | null
          room: string
          status?: string
          stopped_at?: string | null
        }
        Update: {
          created_at?: string
          egress_id?: string | null
          id?: string
          live_url?: string | null
          owner_id?: string
          platform?: string
          platform_live_id?: string | null
          room?: string
          status?: string
          stopped_at?: string | null
        }
        Relationships: []
      }
      live_guest_checkins: {
        Row: {
          created_at: string
          email: string
          full_name: string
          guest_role: string
          id: string
          room_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          guest_role: string
          id?: string
          room_name: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          guest_role?: string
          id?: string
          room_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      live_room_participants: {
        Row: {
          id: string
          joined_at: string | null
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string | null
          room_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_room_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_rooms: {
        Row: {
          api_cost_multiplier: number | null
          cover_image_url: string | null
          created_at: string | null
          creator_id: string
          current_host_id: string | null
          description: string | null
          expires_at: string | null
          for_sale: boolean | null
          government_fund_cents: number | null
          host_elected_at: string | null
          id: string
          invitation_code: string | null
          is_active: boolean | null
          is_private: boolean | null
          is_public: boolean
          join_fee_cents: number | null
          meeting_link: string
          membership_fee_cents: number | null
          name: string
          room_category: string
          sale_initiated_by: string | null
          sale_price_cents: number | null
          updated_at: string | null
          village_type: Database["public"]["Enums"]["village_type"] | null
        }
        ComputedFields: never
        Insert: {
          api_cost_multiplier?: number | null
          cover_image_url?: string | null
          created_at?: string | null
          creator_id: string
          current_host_id?: string | null
          description?: string | null
          expires_at?: string | null
          for_sale?: boolean | null
          government_fund_cents?: number | null
          host_elected_at?: string | null
          id?: string
          invitation_code?: string | null
          is_active?: boolean | null
          is_private?: boolean | null
          is_public?: boolean
          join_fee_cents?: number | null
          meeting_link: string
          membership_fee_cents?: number | null
          name: string
          room_category?: string
          sale_initiated_by?: string | null
          sale_price_cents?: number | null
          updated_at?: string | null
          village_type?: Database["public"]["Enums"]["village_type"] | null
        }
        Update: {
          api_cost_multiplier?: number | null
          cover_image_url?: string | null
          created_at?: string | null
          creator_id?: string
          current_host_id?: string | null
          description?: string | null
          expires_at?: string | null
          for_sale?: boolean | null
          government_fund_cents?: number | null
          host_elected_at?: string | null
          id?: string
          invitation_code?: string | null
          is_active?: boolean | null
          is_private?: boolean | null
          is_public?: boolean
          join_fee_cents?: number | null
          meeting_link?: string
          membership_fee_cents?: number | null
          name?: string
          room_category?: string
          sale_initiated_by?: string | null
          sale_price_cents?: number | null
          updated_at?: string | null
          village_type?: Database["public"]["Enums"]["village_type"] | null
        }
        Relationships: []
      }
      live_session_logs: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          room_name: string
          speaker: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind?: string
          room_name: string
          speaker?: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          room_name?: string
          speaker?: string
          user_id?: string | null
        }
        Relationships: []
      }
      map_search_history: {
        Row: {
          id: string
          query: string
          result_lat: number | null
          result_lng: number | null
          result_name: string | null
          result_type: string | null
          searched_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          query: string
          result_lat?: number | null
          result_lng?: number | null
          result_name?: string | null
          result_type?: string | null
          searched_at?: string | null
          user_id: string
        }
        Update: {
          id?: string
          query?: string
          result_lat?: number | null
          result_lng?: number | null
          result_name?: string | null
          result_type?: string | null
          searched_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      market_themes: {
        Row: {
          created_at: string | null
          description: string | null
          ems_score: number | null
          id: string
          last_updated: string | null
          name: string
          trend_direction: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          ems_score?: number | null
          id?: string
          last_updated?: string | null
          name: string
          trend_direction?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          ems_score?: number | null
          id?: string
          last_updated?: string | null
          name?: string
          trend_direction?: string | null
        }
        Relationships: []
      }
      marketing_posts_log: {
        Row: {
          banner_url: string | null
          company_id: string | null
          created_at: string
          error_message: string | null
          id: string
          linkedin_post_id: string | null
          posted_at: string | null
          status: string
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          company_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          linkedin_post_id?: string | null
          posted_at?: string | null
          status?: string
          template_id?: string | null
        }
        Update: {
          banner_url?: string | null
          company_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          linkedin_post_id?: string | null
          posted_at?: string | null
          status?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_posts_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_posts_log_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "marketing_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_templates: {
        Row: {
          accent_color: string
          background_type: string
          background_value: string
          created_at: string
          created_by: string | null
          font_family: string
          headline: string
          id: string
          is_default: boolean
          layout: string
          name: string
          primary_color: string
          subtext: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          background_type?: string
          background_value?: string
          created_at?: string
          created_by?: string | null
          font_family?: string
          headline?: string
          id?: string
          is_default?: boolean
          layout?: string
          name: string
          primary_color?: string
          subtext?: string
          type?: string
          updated_at?: string
        }
        Update: {
          accent_color?: string
          background_type?: string
          background_value?: string
          created_at?: string
          created_by?: string | null
          font_family?: string
          headline?: string
          id?: string
          is_default?: boolean
          layout?: string
          name?: string
          primary_color?: string
          subtext?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      meeting_transcripts: {
        Row: {
          created_at: string
          duration_seconds: number | null
          host_id: string
          id: string
          language: string | null
          meeting_id: string
          meeting_type: string
          participant_ids: string[] | null
          recorded_at: string | null
          recording_url: string | null
          summary_text: string | null
          title: string | null
          transcript_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          host_id: string
          id?: string
          language?: string | null
          meeting_id: string
          meeting_type: string
          participant_ids?: string[] | null
          recorded_at?: string | null
          recording_url?: string | null
          summary_text?: string | null
          title?: string | null
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          host_id?: string
          id?: string
          language?: string | null
          meeting_id?: string
          meeting_type?: string
          participant_ids?: string[] | null
          recorded_at?: string | null
          recording_url?: string | null
          summary_text?: string | null
          title?: string | null
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      member_update_sends_20261029: {
        Row: {
          email: string
          provider: string | null
          segment: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          email: string
          provider?: string | null
          segment: string
          sent_at?: string
          status?: string
        }
        Update: {
          email?: string
          provider?: string | null
          segment?: string
          sent_at?: string
          status?: string
        }
        Relationships: []
      }
      membership_grants: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          note: string | null
          revoked_at: string | null
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          revoked_at?: string | null
          tier?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          revoked_at?: string | null
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      mentor_availability: {
        Row: {
          created_at: string | null
          day_of_week: number
          end_time: string
          id: string
          is_available: boolean | null
          mentor_id: string
          start_time: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          day_of_week: number
          end_time: string
          id?: string
          is_available?: boolean | null
          mentor_id: string
          start_time: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          day_of_week?: number
          end_time?: string
          id?: string
          is_available?: boolean | null
          mentor_id?: string
          start_time?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      mentor_profiles: {
        Row: {
          average_rating: number | null
          created_at: string | null
          expertise_areas: string[] | null
          hourly_rate: number | null
          id: string
          is_accepting_mentees: boolean | null
          max_mentees: number | null
          scheduling_link: string | null
          success_stories: string[] | null
          total_mentees: number | null
          total_sessions: number | null
          updated_at: string | null
          user_id: string
          years_of_experience: number | null
        }
        ComputedFields: never
        Insert: {
          average_rating?: number | null
          created_at?: string | null
          expertise_areas?: string[] | null
          hourly_rate?: number | null
          id?: string
          is_accepting_mentees?: boolean | null
          max_mentees?: number | null
          scheduling_link?: string | null
          success_stories?: string[] | null
          total_mentees?: number | null
          total_sessions?: number | null
          updated_at?: string | null
          user_id: string
          years_of_experience?: number | null
        }
        Update: {
          average_rating?: number | null
          created_at?: string | null
          expertise_areas?: string[] | null
          hourly_rate?: number | null
          id?: string
          is_accepting_mentees?: boolean | null
          max_mentees?: number | null
          scheduling_link?: string | null
          success_stories?: string[] | null
          total_mentees?: number | null
          total_sessions?: number | null
          updated_at?: string | null
          user_id?: string
          years_of_experience?: number | null
        }
        Relationships: []
      }
      mentoring_sessions: {
        Row: {
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          host_id: string | null
          id: string
          meeting_link: string | null
          mentee_id: string
          mentor_id: string
          mentorship_id: string | null
          notes: string | null
          scheduled_at: string
          status: string | null
          topic: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          host_id?: string | null
          id?: string
          meeting_link?: string | null
          mentee_id: string
          mentor_id: string
          mentorship_id?: string | null
          notes?: string | null
          scheduled_at: string
          status?: string | null
          topic?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          host_id?: string | null
          id?: string
          meeting_link?: string | null
          mentee_id?: string
          mentor_id?: string
          mentorship_id?: string | null
          notes?: string | null
          scheduled_at?: string
          status?: string | null
          topic?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mentoring_sessions_mentorship_id_fkey"
            columns: ["mentorship_id"]
            isOneToOne: false
            referencedRelation: "mentorship_relationships"
            referencedColumns: ["id"]
          },
        ]
      }
      mentorship_relationships: {
        Row: {
          created_at: string | null
          end_date: string | null
          goals: string | null
          id: string
          mentee_id: string
          mentor_id: string
          notes: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          end_date?: string | null
          goals?: string | null
          id?: string
          mentee_id: string
          mentor_id: string
          notes?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          end_date?: string | null
          goals?: string | null
          id?: string
          mentee_id?: string
          mentor_id?: string
          notes?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          original_language: string | null
          read: boolean | null
          receiver_id: string
          sender_id: string
          sentiment_score: number | null
          translated: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          original_language?: string | null
          read?: boolean | null
          receiver_id: string
          sender_id: string
          sentiment_score?: number | null
          translated?: boolean | null
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          original_language?: string | null
          read?: boolean | null
          receiver_id?: string
          sender_id?: string
          sentiment_score?: number | null
          translated?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      module_progress: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          course_id: string
          created_at: string | null
          id: string
          module_id: string
          notes: string | null
          student_id: string
          time_spent_minutes: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          course_id: string
          created_at?: string | null
          id?: string
          module_id: string
          notes?: string | null
          student_id: string
          time_spent_minutes?: number | null
          updated_at?: string | null
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          course_id?: string
          created_at?: string | null
          id?: string
          module_id?: string
          notes?: string | null
          student_id?: string
          time_spent_minutes?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "module_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      mvp_campaign_posts: {
        Row: {
          angle: string | null
          banner_generated: boolean
          created_at: string
          days_left: number | null
          error_message: string | null
          id: string
          linkedin_post_id: string | null
          post_text: string | null
          posted_at: string | null
          status: string
          tracking_code: string | null
          tracking_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          banner_generated?: boolean
          created_at?: string
          days_left?: number | null
          error_message?: string | null
          id?: string
          linkedin_post_id?: string | null
          post_text?: string | null
          posted_at?: string | null
          status?: string
          tracking_code?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Update: {
          angle?: string | null
          banner_generated?: boolean
          created_at?: string
          days_left?: number | null
          error_message?: string | null
          id?: string
          linkedin_post_id?: string | null
          post_text?: string | null
          posted_at?: string | null
          status?: string
          tracking_code?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mvp_campaign_settings: {
        Row: {
          apply_url: string
          created_at: string
          deadline: string
          dedupe_lookback_posts: number
          dedupe_window_days: number
          id: string
          interval_days: number
          is_enabled: boolean
          last_posted_at: string | null
          post_hour_local: number
          similarity_threshold: number
          startups_per_batch: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          apply_url?: string
          created_at?: string
          deadline?: string
          dedupe_lookback_posts?: number
          dedupe_window_days?: number
          id?: string
          interval_days?: number
          is_enabled?: boolean
          last_posted_at?: string | null
          post_hour_local?: number
          similarity_threshold?: number
          startups_per_batch?: number
          updated_at?: string
        }
        Update: {
          apply_url?: string
          created_at?: string
          deadline?: string
          dedupe_lookback_posts?: number
          dedupe_window_days?: number
          id?: string
          interval_days?: number
          is_enabled?: boolean
          last_posted_at?: string | null
          post_hour_local?: number
          similarity_threshold?: number
          startups_per_batch?: number
          updated_at?: string
        }
        Relationships: []
      }
      mvp_grant_sends_20261116: {
        Row: {
          email: string
          sent_at: string
          startup_name: string | null
          status: string
          stripe_session_id: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          sent_at?: string
          startup_name?: string | null
          status?: string
          stripe_session_id?: string | null
        }
        Update: {
          email?: string
          sent_at?: string
          startup_name?: string | null
          status?: string
          stripe_session_id?: string | null
        }
        Relationships: []
      }
      net_group_events: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          group_id: string
          id: string
          location: string | null
          meeting_url: string | null
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          group_id: string
          id?: string
          location?: string | null
          meeting_url?: string | null
          starts_at: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          group_id?: string
          id?: string
          location?: string | null
          meeting_url?: string | null
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "net_group_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "net_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      net_group_invites: {
        Row: {
          created_at: string
          group_id: string
          id: string
          invited_by: string
          invited_user_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          invited_by: string
          invited_user_id: string
          status?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          invited_by?: string
          invited_user_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "net_group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "net_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      net_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "net_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "net_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      net_group_messages: {
        Row: {
          content: string
          created_at: string
          group_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "net_group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "net_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      net_groups: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          category: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_public: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          category?: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_public?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          category?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_public?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_sends: {
        Row: {
          completed_at: string | null
          created_at: string
          error_count: number
          html_snapshot: string | null
          id: string
          last_error: string | null
          recipients_count: number
          sent_count: number
          status: string
          updated_at: string
          week_of: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_count?: number
          html_snapshot?: string | null
          id?: string
          last_error?: string | null
          recipients_count?: number
          sent_count?: number
          status?: string
          updated_at?: string
          week_of: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_count?: number
          html_snapshot?: string | null
          id?: string
          last_error?: string | null
          recipients_count?: number
          sent_count?: number
          status?: string
          updated_at?: string
          week_of?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          message: string | null
          read: boolean | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          message?: string | null
          read?: boolean | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          message?: string | null
          read?: boolean | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      official_mentor_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invitation_token: string
          invited_by: string | null
          last_reminder_sent_at: string | null
          reminder_count: number
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invitation_token: string
          invited_by?: string | null
          last_reminder_sent_at?: string | null
          reminder_count?: number
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_by?: string | null
          last_reminder_sent_at?: string | null
          reminder_count?: number
          status?: string
        }
        Relationships: []
      }
      official_mentor_status: {
        Row: {
          connection_invited: boolean
          created_at: string
          email_verified: boolean
          granted_at: string | null
          id: string
          invitation_id: string | null
          is_official: boolean
          profile_completed: boolean
          referral_commission_rate: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_invited?: boolean
          created_at?: string
          email_verified?: boolean
          granted_at?: string | null
          id?: string
          invitation_id?: string | null
          is_official?: boolean
          profile_completed?: boolean
          referral_commission_rate?: number
          user_id: string
        }
        Update: {
          connection_invited?: boolean
          created_at?: string
          email_verified?: boolean
          granted_at?: string | null
          id?: string
          invitation_id?: string | null
          is_official?: boolean
          profile_completed?: boolean
          referral_commission_rate?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "official_mentor_status_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "official_mentor_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      partners_campaign_posts: {
        Row: {
          angle: string | null
          created_at: string
          error_message: string | null
          generated_at: string
          id: string
          linkedin_post_id: string | null
          post_text: string | null
          posted_at: string | null
          scheduled_for: string | null
          status: string
          tracking_code: string | null
          tracking_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          created_at?: string
          error_message?: string | null
          generated_at?: string
          id?: string
          linkedin_post_id?: string | null
          post_text?: string | null
          posted_at?: string | null
          scheduled_for?: string | null
          status?: string
          tracking_code?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Update: {
          angle?: string | null
          created_at?: string
          error_message?: string | null
          generated_at?: string
          id?: string
          linkedin_post_id?: string | null
          post_text?: string | null
          posted_at?: string | null
          scheduled_for?: string | null
          status?: string
          tracking_code?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      partners_campaign_settings: {
        Row: {
          auto_publish_unreviewed: boolean
          created_at: string
          dedupe_lookback_posts: number
          dedupe_window_days: number
          id: string
          is_enabled: boolean
          landing_url: string
          last_posted_at: string | null
          post_days: number[]
          post_hour_local: number
          similarity_threshold: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_publish_unreviewed?: boolean
          created_at?: string
          dedupe_lookback_posts?: number
          dedupe_window_days?: number
          id?: string
          is_enabled?: boolean
          landing_url?: string
          last_posted_at?: string | null
          post_days?: number[]
          post_hour_local?: number
          similarity_threshold?: number
          updated_at?: string
        }
        Update: {
          auto_publish_unreviewed?: boolean
          created_at?: string
          dedupe_lookback_posts?: number
          dedupe_window_days?: number
          id?: string
          is_enabled?: boolean
          landing_url?: string
          last_posted_at?: string | null
          post_days?: number[]
          post_hour_local?: number
          similarity_threshold?: number
          updated_at?: string
        }
        Relationships: []
      }
      payout_accounts: {
        Row: {
          account_status: string
          country: string | null
          created_at: string
          id: string
          stripe_connect_account_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          country?: string | null
          created_at?: string
          id?: string
          stripe_connect_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_status?: string
          country?: string | null
          created_at?: string
          id?: string
          stripe_connect_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payout_requests: {
        Row: {
          amount_cents: number
          completed_at: string | null
          created_at: string
          id: string
          source: string
          status: string
          stripe_transfer_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          completed_at?: string | null
          created_at?: string
          id?: string
          source?: string
          status?: string
          stripe_transfer_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          source?: string
          status?: string
          stripe_transfer_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pdf_comment_replies: {
        Row: {
          comment_id: string | null
          content: string
          created_at: string | null
          id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          content: string
          created_at?: string | null
          id?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          comment_id?: string | null
          content?: string
          created_at?: string | null
          id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_comment_replies_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "pdf_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_comments: {
        Row: {
          content: string
          created_at: string | null
          id: string
          page_number: number
          resolved: boolean | null
          session_id: string
          updated_at: string | null
          user_id: string
          x_position: number
          y_position: number
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          page_number: number
          resolved?: boolean | null
          session_id: string
          updated_at?: string | null
          user_id: string
          x_position: number
          y_position: number
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          page_number?: number
          resolved?: boolean | null
          session_id?: string
          updated_at?: string | null
          user_id?: string
          x_position?: number
          y_position?: number
        }
        Relationships: []
      }
      pitch_meetings: {
        Row: {
          company_id: string
          created_at: string
          duration_minutes: number
          host_id: string | null
          id: string
          investor_id: string
          meeting_link: string | null
          meeting_notes: string | null
          outcome: string | null
          scheduled_date: string
          startup_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          duration_minutes?: number
          host_id?: string | null
          id?: string
          investor_id: string
          meeting_link?: string | null
          meeting_notes?: string | null
          outcome?: string | null
          scheduled_date: string
          startup_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          duration_minutes?: number
          host_id?: string | null
          id?: string
          investor_id?: string
          meeting_link?: string | null
          meeting_notes?: string | null
          outcome?: string | null
          scheduled_date?: string
          startup_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pitch_meetings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_credit_standard: {
        Row: {
          credit_usd: number
          monthly_credits: number
          plan: string
          price_usd: number
        }
        ComputedFields: never
        Insert: {
          credit_usd?: number
          monthly_credits: number
          plan: string
          price_usd: number
        }
        Update: {
          credit_usd?: number
          monthly_credits?: number
          plan?: string
          price_usd?: number
        }
        Relationships: []
      }
      portfolio_companies: {
        Row: {
          company_logo_url: string | null
          company_name: string
          created_at: string | null
          description: string | null
          exit_status: string | null
          id: string
          industry: string | null
          investment_amount: number | null
          investment_year: number | null
          investor_id: string
          stage: string | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          company_logo_url?: string | null
          company_name: string
          created_at?: string | null
          description?: string | null
          exit_status?: string | null
          id?: string
          industry?: string | null
          investment_amount?: number | null
          investment_year?: number | null
          investor_id: string
          stage?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          company_logo_url?: string | null
          company_name?: string
          created_at?: string | null
          description?: string | null
          exit_status?: string | null
          id?: string
          industry?: string | null
          investment_amount?: number | null
          investment_year?: number | null
          investor_id?: string
          stage?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      post_bookmarks: {
        Row: {
          created_at: string | null
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          likes_count: number
          parent_comment_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          likes_count?: number
          parent_comment_id?: string | null
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          likes_count?: number
          parent_comment_id?: string | null
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      prediction_votes: {
        Row: {
          created_at: string
          id: string
          probability: number
          question_id: string
          stake_credits: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          probability: number
          question_id: string
          stake_credits?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          probability?: number
          question_id?: string
          stake_credits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_listings: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          description: string | null
          id: string
          images: string[]
          kind: string
          price_cents: number
          title: string
          updated_at: string
          user_id: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          images?: string[]
          kind?: string
          price_cents?: number
          title: string
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          images?: string[]
          kind?: string
          price_cents?: number
          title?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      profile_media: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          media_type: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          media_type?: string
          url: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          media_type?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_sales: {
        Row: {
          amount_cents: number
          buyer_email: string | null
          buyer_id: string | null
          created_at: string
          currency: string
          id: string
          listing_id: string | null
          listing_title: string
          platform_fee_cents: number
          quantity: number
          seller_id: string
          status: string
          stripe_session_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          buyer_email?: string | null
          buyer_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          listing_id?: string | null
          listing_title: string
          platform_fee_cents: number
          quantity?: number
          seller_id: string
          status?: string
          stripe_session_id: string
        }
        Update: {
          amount_cents?: number
          buyer_email?: string | null
          buyer_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          listing_id?: string | null
          listing_title?: string
          platform_fee_cents?: number
          quantity?: number
          seller_id?: string
          status?: string
          stripe_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_sales_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "profile_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_sections: {
        Row: {
          body: string | null
          created_at: string
          file_url: string | null
          id: string
          kind: string
          position: number
          title: string
          updated_at: string
          user_id: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          kind?: string
          position?: number
          title: string
          updated_at?: string
          user_id: string
          visible?: boolean
        }
        Update: {
          body?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          kind?: string
          position?: number
          title?: string
          updated_at?: string
          user_id?: string
          visible?: boolean
        }
        Relationships: []
      }
      profile_views: {
        Row: {
          created_at: string | null
          id: string
          viewed_profile_id: string
          viewer_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          viewed_profile_id: string
          viewer_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          viewed_profile_id?: string
          viewer_id?: string | null
        }
        Relationships: []
      }
      profiles_data: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string | null
          followers_count: number | null
          following_count: number | null
          full_name: string | null
          id: string
          industry: string | null
          is_official_mentor: boolean
          is_online: boolean | null
          last_profile_update: string | null
          last_seen: string | null
          linkedin_url: string | null
          location: string | null
          newsletter_opt_out: boolean
          profile_views_count: number | null
          resume_url: string | null
          update_count: number | null
          updated_at: string
          user_id: string
          venezuela_rebuild: boolean
          website: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string | null
          id?: string
          industry?: string | null
          is_official_mentor?: boolean
          is_online?: boolean | null
          last_profile_update?: string | null
          last_seen?: string | null
          linkedin_url?: string | null
          location?: string | null
          newsletter_opt_out?: boolean
          profile_views_count?: number | null
          resume_url?: string | null
          update_count?: number | null
          updated_at?: string
          user_id: string
          venezuela_rebuild?: boolean
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string | null
          id?: string
          industry?: string | null
          is_official_mentor?: boolean
          is_online?: boolean | null
          last_profile_update?: string | null
          last_seen?: string | null
          linkedin_url?: string | null
          location?: string | null
          newsletter_opt_out?: boolean
          profile_views_count?: number | null
          resume_url?: string | null
          update_count?: number | null
          updated_at?: string
          user_id?: string
          venezuela_rebuild?: boolean
          website?: string | null
        }
        Relationships: []
      }
      project_favorites: {
        Row: {
          created_at: string
          id: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_favorites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "lightpaper_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      proposals: {
        Row: {
          client_address: string | null
          client_company: string | null
          client_email: string | null
          client_name: string
          created_at: string
          created_by: string | null
          currency: string
          discount: number
          id: string
          issue_date: string
          items: NonNullable<Json>
          notes: string | null
          proposal_number: string
          status: string
          subtotal: number
          tax_amount: number
          tax_rate: number
          terms: string | null
          title: string
          total: number
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          client_address?: string | null
          client_company?: string | null
          client_email?: string | null
          client_name: string
          created_at?: string
          created_by?: string | null
          currency?: string
          discount?: number
          id?: string
          issue_date?: string
          items?: NonNullable<Json>
          notes?: string | null
          proposal_number: string
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          terms?: string | null
          title?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          client_address?: string | null
          client_company?: string | null
          client_email?: string | null
          client_name?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          discount?: number
          id?: string
          issue_date?: string
          items?: NonNullable<Json>
          notes?: string | null
          proposal_number?: string
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          terms?: string | null
          title?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      prototype_projects: {
        Row: {
          created_at: string
          design: NonNullable<Json>
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          design?: NonNullable<Json>
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          design?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prototype_quote_requests: {
        Row: {
          checklist: NonNullable<Json>
          contact_email: string
          created_at: string
          id: string
          notes: string | null
          package: NonNullable<Json>
          project_id: string | null
          project_name: string
          quantity: number
          status: string
          target_date: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          contact_email: string
          created_at?: string
          id?: string
          notes?: string | null
          package?: NonNullable<Json>
          project_id?: string | null
          project_name: string
          quantity?: number
          status?: string
          target_date?: string | null
          user_id: string
        }
        Update: {
          checklist?: NonNullable<Json>
          contact_email?: string
          created_at?: string
          id?: string
          notes?: string | null
          package?: NonNullable<Json>
          project_id?: string | null
          project_name?: string
          quantity?: number
          status?: string
          target_date?: string | null
          user_id?: string
        }
        Relationships: []
      }
      public_cohort_applications: {
        Row: {
          applied_at: string | null
          cohort_id: string | null
          created_at: string | null
          email: string
          founder_name: string
          has_revenue: boolean | null
          has_working_mvp: boolean | null
          id: string
          industry: string | null
          interview_date: string | null
          is_incorporated: boolean | null
          phone: string | null
          pitch_deck_url: string | null
          referral_code: string | null
          reviewed_at: string | null
          reviewer_notes: string | null
          stage: string | null
          startup_name: string
          status: string | null
          video_pitch_url: string | null
          website: string | null
          why_applying: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          cohort_id?: string | null
          created_at?: string | null
          email: string
          founder_name: string
          has_revenue?: boolean | null
          has_working_mvp?: boolean | null
          id?: string
          industry?: string | null
          interview_date?: string | null
          is_incorporated?: boolean | null
          phone?: string | null
          pitch_deck_url?: string | null
          referral_code?: string | null
          reviewed_at?: string | null
          reviewer_notes?: string | null
          stage?: string | null
          startup_name: string
          status?: string | null
          video_pitch_url?: string | null
          website?: string | null
          why_applying?: string | null
        }
        Update: {
          applied_at?: string | null
          cohort_id?: string | null
          created_at?: string | null
          email?: string
          founder_name?: string
          has_revenue?: boolean | null
          has_working_mvp?: boolean | null
          id?: string
          industry?: string | null
          interview_date?: string | null
          is_incorporated?: boolean | null
          phone?: string | null
          pitch_deck_url?: string | null
          referral_code?: string | null
          reviewed_at?: string | null
          reviewer_notes?: string | null
          stage?: string | null
          startup_name?: string
          status?: string | null
          video_pitch_url?: string | null
          website?: string | null
          why_applying?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_cohort_applications_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "accelerator_cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      public_internship_applications: {
        Row: {
          applicant_email: string
          applicant_name: string
          applicant_phone: string | null
          cover_letter: string | null
          created_at: string | null
          id: string
          internship_id: string
          resume_url: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_email: string
          applicant_name: string
          applicant_phone?: string | null
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          internship_id: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          applicant_email?: string
          applicant_name?: string
          applicant_phone?: string | null
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          internship_id?: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_internship_applications_internship_id_fkey"
            columns: ["internship_id"]
            isOneToOne: false
            referencedRelation: "internships"
            referencedColumns: ["id"]
          },
        ]
      }
      public_job_applications: {
        Row: {
          applicant_email: string
          applicant_name: string
          applicant_phone: string | null
          cover_letter: string | null
          created_at: string | null
          id: string
          job_id: string
          resume_url: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_email: string
          applicant_name: string
          applicant_phone?: string | null
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          job_id: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          applicant_email?: string
          applicant_name?: string
          applicant_phone?: string | null
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          job_id?: string
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      recording_sessions: {
        Row: {
          camera_id: string
          camera_name: string
          created_at: string | null
          duration_mode: string | null
          id: string
          image_url: string | null
          last_capture_at: string | null
          refresh_rate: number | null
          scheduled_stop_at: string | null
          snapshot_count: number | null
          started_at: string
          status: string | null
          stopped_at: string | null
          storage_path: string | null
          thumbnail_path: string | null
          total_size_bytes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          camera_id: string
          camera_name: string
          created_at?: string | null
          duration_mode?: string | null
          id?: string
          image_url?: string | null
          last_capture_at?: string | null
          refresh_rate?: number | null
          scheduled_stop_at?: string | null
          snapshot_count?: number | null
          started_at?: string
          status?: string | null
          stopped_at?: string | null
          storage_path?: string | null
          thumbnail_path?: string | null
          total_size_bytes?: number | null
          user_id: string
        }
        Update: {
          camera_id?: string
          camera_name?: string
          created_at?: string | null
          duration_mode?: string | null
          id?: string
          image_url?: string | null
          last_capture_at?: string | null
          refresh_rate?: number | null
          scheduled_stop_at?: string | null
          snapshot_count?: number | null
          started_at?: string
          status?: string | null
          stopped_at?: string | null
          storage_path?: string | null
          thumbnail_path?: string | null
          total_size_bytes?: number | null
          user_id?: string
        }
        Relationships: []
      }
      referral_accounts: {
        Row: {
          admin_notes: string | null
          application_message: string | null
          created_at: string
          id: string
          payout_status: string | null
          referral_code: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          stripe_connect_account_id: string | null
          total_clicks: number
          total_earned_cents: number
          total_referrals: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          application_message?: string | null
          created_at?: string
          id?: string
          payout_status?: string | null
          referral_code: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stripe_connect_account_id?: string | null
          total_clicks?: number
          total_earned_cents?: number
          total_referrals?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          application_message?: string | null
          created_at?: string
          id?: string
          payout_status?: string | null
          referral_code?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stripe_connect_account_id?: string | null
          total_clicks?: number
          total_earned_cents?: number
          total_referrals?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_clicks: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          link_id: string | null
          referral_code: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          link_id?: string | null
          referral_code: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          link_id?: string | null
          referral_code?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_clicks_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "referral_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_clicks_referral_code_fkey"
            columns: ["referral_code"]
            isOneToOne: false
            referencedRelation: "referral_accounts"
            referencedColumns: ["referral_code"]
          },
        ]
      }
      referral_conversions: {
        Row: {
          commission_cents: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string | null
          program_type: string
          referral_code: string | null
          referred_user_id: string
          referrer_id: string
          status: string
          stripe_subscription_id: string | null
          subscription_amount_cents: number
          subscription_tier: string | null
        }
        ComputedFields: never
        Insert: {
          commission_cents?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          program_type?: string
          referral_code?: string | null
          referred_user_id: string
          referrer_id: string
          status?: string
          stripe_subscription_id?: string | null
          subscription_amount_cents?: number
          subscription_tier?: string | null
        }
        Update: {
          commission_cents?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          program_type?: string
          referral_code?: string | null
          referred_user_id?: string
          referrer_id?: string
          status?: string
          stripe_subscription_id?: string | null
          subscription_amount_cents?: number
          subscription_tier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_conversions_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "referral_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_links: {
        Row: {
          account_id: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          referral_code: string
          total_clicks: number
          total_conversions: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          referral_code: string
          total_clicks?: number
          total_conversions?: number
          updated_at?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          referral_code?: string
          total_clicks?: number
          total_conversions?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_links_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "referral_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      regus_locations: {
        Row: {
          address: string
          amenities: string[] | null
          capacity: number | null
          city: string
          country: string
          created_at: string
          id: string
          image_url: string | null
          images: string[] | null
          is_active: boolean
          latitude: number
          longitude: number
          name: string
          office_type: string
          rating: number | null
          updated_at: string
          videos: string[] | null
        }
        ComputedFields: never
        Insert: {
          address: string
          amenities?: string[] | null
          capacity?: number | null
          city: string
          country: string
          created_at?: string
          id?: string
          image_url?: string | null
          images?: string[] | null
          is_active?: boolean
          latitude: number
          longitude: number
          name: string
          office_type?: string
          rating?: number | null
          updated_at?: string
          videos?: string[] | null
        }
        Update: {
          address?: string
          amenities?: string[] | null
          capacity?: number | null
          city?: string
          country?: string
          created_at?: string
          id?: string
          image_url?: string | null
          images?: string[] | null
          is_active?: boolean
          latitude?: number
          longitude?: number
          name?: string
          office_type?: string
          rating?: number | null
          updated_at?: string
          videos?: string[] | null
        }
        Relationships: []
      }
      resource_bookmarks: {
        Row: {
          created_at: string
          id: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_bookmarks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          address: string | null
          author_id: string | null
          banner_url: string | null
          category: string | null
          city: string | null
          confirmations_count: number
          contact_email: string | null
          content: string | null
          country: string | null
          created_at: string
          description: string | null
          grant_amount_max_usd: number | null
          grant_amount_text: string | null
          grant_applicant_types: string[]
          grant_country_focus: string | null
          grant_deadline: string | null
          grant_eligibility_tags: string[]
          grant_external_id: string | null
          grant_industries: string[]
          grant_is_rolling: boolean
          grant_last_verified_at: string | null
          grant_required_steps: string[]
          grant_sfh_applicant: string | null
          grant_sfh_status: string | null
          grant_source_url: string | null
          grant_state_focus: string | null
          grant_status: string | null
          grant_us_based_required: boolean
          grant_women_owned_required: boolean
          id: string
          is_emergency: boolean
          is_featured: boolean | null
          is_flagship: boolean | null
          is_official_partner: boolean | null
          is_verified: boolean | null
          journey_steps: string[] | null
          latitude: number | null
          linked_accelerator_id: string | null
          location_type: string
          logo_url: string | null
          longitude: number | null
          resource_type: string
          tags: string[] | null
          title: string
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          author_id?: string | null
          banner_url?: string | null
          category?: string | null
          city?: string | null
          confirmations_count?: number
          contact_email?: string | null
          content?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          grant_amount_max_usd?: number | null
          grant_amount_text?: string | null
          grant_applicant_types?: string[]
          grant_country_focus?: string | null
          grant_deadline?: string | null
          grant_eligibility_tags?: string[]
          grant_external_id?: string | null
          grant_industries?: string[]
          grant_is_rolling?: boolean
          grant_last_verified_at?: string | null
          grant_required_steps?: string[]
          grant_sfh_applicant?: string | null
          grant_sfh_status?: string | null
          grant_source_url?: string | null
          grant_state_focus?: string | null
          grant_status?: string | null
          grant_us_based_required?: boolean
          grant_women_owned_required?: boolean
          id?: string
          is_emergency?: boolean
          is_featured?: boolean | null
          is_flagship?: boolean | null
          is_official_partner?: boolean | null
          is_verified?: boolean | null
          journey_steps?: string[] | null
          latitude?: number | null
          linked_accelerator_id?: string | null
          location_type?: string
          logo_url?: string | null
          longitude?: number | null
          resource_type?: string
          tags?: string[] | null
          title: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          address?: string | null
          author_id?: string | null
          banner_url?: string | null
          category?: string | null
          city?: string | null
          confirmations_count?: number
          contact_email?: string | null
          content?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          grant_amount_max_usd?: number | null
          grant_amount_text?: string | null
          grant_applicant_types?: string[]
          grant_country_focus?: string | null
          grant_deadline?: string | null
          grant_eligibility_tags?: string[]
          grant_external_id?: string | null
          grant_industries?: string[]
          grant_is_rolling?: boolean
          grant_last_verified_at?: string | null
          grant_required_steps?: string[]
          grant_sfh_applicant?: string | null
          grant_sfh_status?: string | null
          grant_source_url?: string | null
          grant_state_focus?: string | null
          grant_status?: string | null
          grant_us_based_required?: boolean
          grant_women_owned_required?: boolean
          id?: string
          is_emergency?: boolean
          is_featured?: boolean | null
          is_flagship?: boolean | null
          is_official_partner?: boolean | null
          is_verified?: boolean | null
          journey_steps?: string[] | null
          latitude?: number | null
          linked_accelerator_id?: string | null
          location_type?: string
          logo_url?: string | null
          longitude?: number | null
          resource_type?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_linked_accelerator_id_fkey"
            columns: ["linked_accelerator_id"]
            isOneToOne: false
            referencedRelation: "accelerator_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_progress: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          created_at: string | null
          id: string
          notes: string | null
          step_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          step_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          step_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      route_history: {
        Row: {
          avoid_tolls: boolean | null
          created_at: string | null
          destination_lat: number
          destination_lng: number
          destination_name: string
          distance_meters: number | null
          duration_seconds: number | null
          id: string
          origin_lat: number
          origin_lng: number
          origin_name: string
          route_geometry: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avoid_tolls?: boolean | null
          created_at?: string | null
          destination_lat: number
          destination_lng: number
          destination_name: string
          distance_meters?: number | null
          duration_seconds?: number | null
          id?: string
          origin_lat: number
          origin_lng: number
          origin_name: string
          route_geometry?: Json | null
          user_id: string
        }
        Update: {
          avoid_tolls?: boolean | null
          created_at?: string | null
          destination_lat?: number
          destination_lng?: number
          destination_name?: string
          distance_meters?: number | null
          duration_seconds?: number | null
          id?: string
          origin_lat?: number
          origin_lng?: number
          origin_name?: string
          route_geometry?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      saved_locations: {
        Row: {
          address: string | null
          created_at: string | null
          icon: string | null
          id: string
          lat: number
          lng: number
          name: string
          place_type: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string | null
          icon?: string | null
          id?: string
          lat: number
          lng: number
          name: string
          place_type?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string | null
          icon?: string | null
          id?: string
          lat?: number
          lng?: number
          name?: string
          place_type?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      scheduled_emails: {
        Row: {
          body: NonNullable<Json>
          created_at: string
          created_by: string | null
          email_type: string
          error_count: number
          function_name: string
          id: string
          label: string
          last_error: string | null
          mode: string
          processed_at: string | null
          recipient_field: string
          recipients: string[]
          scheduled_at: string
          sent_count: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          email_type: string
          error_count?: number
          function_name: string
          id?: string
          label: string
          last_error?: string | null
          mode?: string
          processed_at?: string | null
          recipient_field?: string
          recipients?: string[]
          scheduled_at: string
          sent_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          body?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          email_type?: string
          error_count?: number
          function_name?: string
          id?: string
          label?: string
          last_error?: string | null
          mode?: string
          processed_at?: string | null
          recipient_field?: string
          recipients?: string[]
          scheduled_at?: string
          sent_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          resource_id: string | null
          resource_type: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      session_feedback: {
        Row: {
          created_at: string | null
          feedback_text: string | null
          given_by: string
          helpful_aspects: string[] | null
          id: string
          improvement_areas: string[] | null
          rating: number | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          feedback_text?: string | null
          given_by: string
          helpful_aspects?: string[] | null
          id?: string
          improvement_areas?: string[] | null
          rating?: number | null
          session_id: string
        }
        Update: {
          created_at?: string | null
          feedback_text?: string | null
          given_by?: string
          helpful_aspects?: string[] | null
          id?: string
          improvement_areas?: string[] | null
          rating?: number | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_feedback_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "mentoring_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_document_edits: {
        Row: {
          action: string
          chars_delta: number | null
          created_at: string
          document_id: string
          editor_email: string | null
          editor_id: string | null
          editor_name: string
          id: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          chars_delta?: number | null
          created_at?: string
          document_id: string
          editor_email?: string | null
          editor_id?: string | null
          editor_name: string
          id?: string
          summary?: string | null
        }
        Update: {
          action?: string
          chars_delta?: number | null
          created_at?: string
          document_id?: string
          editor_email?: string | null
          editor_id?: string | null
          editor_name?: string
          id?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sign_document_edits_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sign_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_documents: {
        Row: {
          access_mode: string
          content_html: string | null
          created_at: string
          file_url: string | null
          id: string
          owner_id: string
          project_id: string | null
          recipient_email: string | null
          recipient_name: string | null
          recipient_user_id: string | null
          share_token: string
          signer_message: string | null
          source_type: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_mode?: string
          content_html?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          owner_id: string
          project_id?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_user_id?: string | null
          share_token?: string
          signer_message?: string | null
          source_type?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          access_mode?: string
          content_html?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          owner_id?: string
          project_id?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_user_id?: string | null
          share_token?: string
          signer_message?: string | null
          source_type?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sign_signatures: {
        Row: {
          document_id: string
          field_index: number | null
          id: string
          note: string | null
          signature_data: string
          signed_at: string
          signer_email: string
          signer_name: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          field_index?: number | null
          id?: string
          note?: string | null
          signature_data: string
          signed_at?: string
          signer_email: string
          signer_name: string
        }
        Update: {
          document_id?: string
          field_index?: number | null
          id?: string
          note?: string | null
          signature_data?: string
          signed_at?: string
          signer_email?: string
          signer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sign_signatures_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sign_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      socialite_ai_config: {
        Row: {
          base_url: string | null
          enabled: boolean
          id: number
          image_model: string | null
          key_cipher: string | null
          key_hint: string | null
          model: string | null
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_url?: string | null
          enabled?: boolean
          id?: number
          image_model?: string | null
          key_cipher?: string | null
          key_hint?: string | null
          model?: string | null
          provider?: string
          updated_at?: string
        }
        Update: {
          base_url?: string | null
          enabled?: boolean
          id?: number
          image_model?: string | null
          key_cipher?: string | null
          key_hint?: string | null
          model?: string | null
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_api_keys: {
        Row: {
          created_at: string
          id: string
          key_hash: string
          last_used_at: string | null
          name: string
          owner_id: string
          prefix: string
          revoked_at: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          last_used_at?: string | null
          name: string
          owner_id: string
          prefix: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Update: {
          created_at?: string
          id?: string
          key_hash?: string
          last_used_at?: string | null
          name?: string
          owner_id?: string
          prefix?: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Relationships: []
      }
      socialite_api_requests: {
        Row: {
          created_at: string
          id: number
          ip_hash: string | null
          key_id: string
          method: string
          owner_id: string
          path: string
          status: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          ip_hash?: string | null
          key_id: string
          method: string
          owner_id: string
          path: string
          status: number
        }
        Update: {
          created_at?: string
          id?: number
          ip_hash?: string | null
          key_id?: string
          method?: string
          owner_id?: string
          path?: string
          status?: number
        }
        Relationships: []
      }
      socialite_autopilot: {
        Row: {
          active: boolean
          created_at: string
          hashtag_sets: string[]
          id: string
          owner_id: string
          platforms: string[]
          state: NonNullable<Json>
          story_count: number
          templates: string[]
          times: string[]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          hashtag_sets?: string[]
          id?: string
          owner_id: string
          platforms?: string[]
          state?: NonNullable<Json>
          story_count?: number
          templates?: string[]
          times?: string[]
          timezone?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          hashtag_sets?: string[]
          id?: string
          owner_id?: string
          platforms?: string[]
          state?: NonNullable<Json>
          story_count?: number
          templates?: string[]
          times?: string[]
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_billing_config: {
        Row: {
          config: NonNullable<Json>
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      socialite_contacts: {
        Row: {
          created_at: string
          email: string | null
          id: string
          last_channel: string | null
          last_sent_at: string | null
          name: string
          owner_id: string
          phone: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          last_channel?: string | null
          last_sent_at?: string | null
          name?: string
          owner_id?: string
          phone?: string | null
          source?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          last_channel?: string | null
          last_sent_at?: string | null
          name?: string
          owner_id?: string
          phone?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_credentials: {
        Row: {
          account_id: string | null
          extra_id: string | null
          id: string
          owner_id: string | null
          platform: string
          token_cipher: string
          token_hint: string | null
          updated_at: string
          updated_by: string | null
          verified_name: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          extra_id?: string | null
          id?: string
          owner_id?: string | null
          platform: string
          token_cipher: string
          token_hint?: string | null
          updated_at?: string
          updated_by?: string | null
          verified_name?: string | null
        }
        Update: {
          account_id?: string | null
          extra_id?: string | null
          id?: string
          owner_id?: string | null
          platform?: string
          token_cipher?: string
          token_hint?: string | null
          updated_at?: string
          updated_by?: string | null
          verified_name?: string | null
        }
        Relationships: []
      }
      socialite_credit_ledger: {
        Row: {
          amount_usd: number
          created_at: string
          delta: number
          id: string
          reason: string
          stripe_session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd?: number
          created_at?: string
          delta: number
          id?: string
          reason: string
          stripe_session_id?: string | null
          user_id: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          stripe_session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      socialite_knowledge: {
        Row: {
          active: boolean
          content: string
          created_at: string
          id: string
          image_path: string | null
          kind: string
          owner_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          content?: string
          created_at?: string
          id?: string
          image_path?: string | null
          kind?: string
          owner_id: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          content?: string
          created_at?: string
          id?: string
          image_path?: string | null
          kind?: string
          owner_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_plans: {
        Row: {
          active: boolean
          features: string[]
          id: string
          limits: NonNullable<Json>
          monthly_price: number
          name: string
          sort: number
          updated_at: string
          yearly_price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          features?: string[]
          id: string
          limits?: NonNullable<Json>
          monthly_price?: number
          name: string
          sort?: number
          updated_at?: string
          yearly_price?: number
        }
        Update: {
          active?: boolean
          features?: string[]
          id?: string
          limits?: NonNullable<Json>
          monthly_price?: number
          name?: string
          sort?: number
          updated_at?: string
          yearly_price?: number
        }
        Relationships: []
      }
      socialite_scheduled: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          payload: NonNullable<Json>
          result: Json | null
          send_at: string
          status: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          payload?: NonNullable<Json>
          result?: Json | null
          send_at: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          result?: Json | null
          send_at?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_shield_events: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          level: string
          message: string
          owner_id: string
          rule: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          level: string
          message: string
          owner_id: string
          rule: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          level?: string
          message?: string
          owner_id?: string
          rule?: string
        }
        Relationships: []
      }
      socialite_shield_flags: {
        Row: {
          block_count: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision: string | null
          id: string
          owner_id: string
          reason: string
          severity: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_count?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          id?: string
          owner_id: string
          reason: string
          severity?: string
          status?: string
          updated_at?: string
        }
        Update: {
          block_count?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          id?: string
          owner_id?: string
          reason?: string
          severity?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_shield_rules: {
        Row: {
          config: NonNullable<Json>
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      socialite_shield_status: {
        Row: {
          note: string | null
          owner_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          note?: string | null
          owner_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          note?: string | null
          owner_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      socialite_state: {
        Row: {
          key: string
          owner_id: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          owner_id?: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          owner_id?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      socialite_subscriptions: {
        Row: {
          ai_addon: boolean
          ai_addon_subscription_id: string | null
          current_period_end: string | null
          plan_id: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_addon?: boolean
          ai_addon_subscription_id?: string | null
          current_period_end?: string | null
          plan_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_addon?: boolean
          ai_addon_subscription_id?: string | null
          current_period_end?: string | null
          plan_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      socialite_usage: {
        Row: {
          created_at: string
          credits: number
          id: string
          kind: string
          meta: NonNullable<Json>
          units: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: number
          id?: string
          kind: string
          meta?: NonNullable<Json>
          units?: number
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          id?: string
          kind?: string
          meta?: NonNullable<Json>
          units?: number
          user_id?: string
        }
        Relationships: []
      }
      soft_landing_requests: {
        Row: {
          additional_notes: string | null
          admin_notes: string | null
          annual_revenue: string | null
          business_registration_number: string | null
          company_description: string | null
          company_industry: string | null
          company_name: string
          company_website: string | null
          created_at: string
          expansion_goals: string | null
          id: string
          is_corporate_subscriber: boolean
          number_of_employees: string | null
          price_cents: number
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_country: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          admin_notes?: string | null
          annual_revenue?: string | null
          business_registration_number?: string | null
          company_description?: string | null
          company_industry?: string | null
          company_name: string
          company_website?: string | null
          created_at?: string
          expansion_goals?: string | null
          id?: string
          is_corporate_subscriber?: boolean
          number_of_employees?: string | null
          price_cents?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_country: string
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_notes?: string | null
          admin_notes?: string | null
          annual_revenue?: string | null
          business_registration_number?: string | null
          company_description?: string | null
          company_industry?: string | null
          company_name?: string
          company_website?: string | null
          created_at?: string
          expansion_goals?: string | null
          id?: string
          is_corporate_subscriber?: boolean
          number_of_employees?: string | null
          price_cents?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_country?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      startup_advisor_assignments: {
        Row: {
          advisor_id: string
          assigned_at: string | null
          assigned_by: string
          cohort_startup_id: string
          ended_at: string | null
          expertise_area: string | null
          id: string
          notes: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          advisor_id: string
          assigned_at?: string | null
          assigned_by: string
          cohort_startup_id: string
          ended_at?: string | null
          expertise_area?: string | null
          id?: string
          notes?: string | null
          status?: string | null
        }
        Update: {
          advisor_id?: string
          assigned_at?: string | null
          assigned_by?: string
          cohort_startup_id?: string
          ended_at?: string | null
          expertise_area?: string | null
          id?: string
          notes?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "startup_advisor_assignments_cohort_startup_id_fkey"
            columns: ["cohort_startup_id"]
            isOneToOne: false
            referencedRelation: "cohort_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      startup_engagement_queue: {
        Row: {
          company_name: string | null
          created_at: string
          document_id: string | null
          due_at: string
          email: string
          id: string
          meta: NonNullable<Json>
          period: string
          sent_at: string | null
          status: string
          step: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          created_at?: string
          document_id?: string | null
          due_at?: string
          email: string
          id?: string
          meta?: NonNullable<Json>
          period?: string
          sent_at?: string | null
          status?: string
          step: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          document_id?: string | null
          due_at?: string
          email?: string
          id?: string
          meta?: NonNullable<Json>
          period?: string
          sent_at?: string | null
          status?: string
          step?: string
        }
        Relationships: [
          {
            foreignKeyName: "startup_engagement_queue_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sign_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      startup_journey_milestones: {
        Row: {
          cohort_startup_id: string
          completed_date: string | null
          created_at: string | null
          description: string | null
          evidence_url: string | null
          id: string
          milestone_name: string
          order_index: number | null
          status: string | null
          target_date: string | null
          updated_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          cohort_startup_id: string
          completed_date?: string | null
          created_at?: string | null
          description?: string | null
          evidence_url?: string | null
          id?: string
          milestone_name: string
          order_index?: number | null
          status?: string | null
          target_date?: string | null
          updated_at?: string | null
          verified_by?: string | null
        }
        Update: {
          cohort_startup_id?: string
          completed_date?: string | null
          created_at?: string | null
          description?: string | null
          evidence_url?: string | null
          id?: string
          milestone_name?: string
          order_index?: number | null
          status?: string | null
          target_date?: string | null
          updated_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "startup_journey_milestones_cohort_startup_id_fkey"
            columns: ["cohort_startup_id"]
            isOneToOne: false
            referencedRelation: "cohort_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      startup_mentor_assignments: {
        Row: {
          assigned_at: string | null
          assigned_by: string
          cohort_startup_id: string
          ended_at: string | null
          focus_area: string | null
          id: string
          mentor_id: string
          notes: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_by: string
          cohort_startup_id: string
          ended_at?: string | null
          focus_area?: string | null
          id?: string
          mentor_id: string
          notes?: string | null
          status?: string | null
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string
          cohort_startup_id?: string
          ended_at?: string | null
          focus_area?: string | null
          id?: string
          mentor_id?: string
          notes?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "startup_mentor_assignments_cohort_startup_id_fkey"
            columns: ["cohort_startup_id"]
            isOneToOne: false
            referencedRelation: "cohort_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      startup_scores: {
        Row: {
          cc_capital_efficiency: number | null
          cc_exit_environment: number | null
          cc_founder_team_quality: number | null
          cc_intellectual_property: number | null
          cc_product_market_fit: number | null
          cc_recurring_revenue_ratio: number | null
          cc_regulatory_momentum: number | null
          cc_strategic_partnerships: number | null
          cc_supply_chain_stability: number | null
          cc_tech_replacement_risk: number | null
          cohort_startup_id: string | null
          company_coefficient: number | null
          company_id: string
          core_score: number | null
          created_at: string | null
          id: string
          market_ems_score: number | null
          notes: string | null
          primary_market: string | null
          scored_at: string | null
          scored_by: string | null
          startup_score: number | null
          traction_score: number | null
          ts_retention_rate: number | null
          ts_revenue_growth: number | null
          ts_sales_cycle_days: number | null
          ts_stage: string | null
          ts_user_pilot_count: number | null
          updated_at: string | null
          weight_alpha: number | null
          weight_beta: number | null
          weight_gamma: number | null
        }
        ComputedFields: never
        Insert: {
          cc_capital_efficiency?: number | null
          cc_exit_environment?: number | null
          cc_founder_team_quality?: number | null
          cc_intellectual_property?: number | null
          cc_product_market_fit?: number | null
          cc_recurring_revenue_ratio?: number | null
          cc_regulatory_momentum?: number | null
          cc_strategic_partnerships?: number | null
          cc_supply_chain_stability?: number | null
          cc_tech_replacement_risk?: number | null
          cohort_startup_id?: string | null
          company_coefficient?: number | null
          company_id: string
          core_score?: number | null
          created_at?: string | null
          id?: string
          market_ems_score?: number | null
          notes?: string | null
          primary_market?: string | null
          scored_at?: string | null
          scored_by?: string | null
          startup_score?: number | null
          traction_score?: number | null
          ts_retention_rate?: number | null
          ts_revenue_growth?: number | null
          ts_sales_cycle_days?: number | null
          ts_stage?: string | null
          ts_user_pilot_count?: number | null
          updated_at?: string | null
          weight_alpha?: number | null
          weight_beta?: number | null
          weight_gamma?: number | null
        }
        Update: {
          cc_capital_efficiency?: number | null
          cc_exit_environment?: number | null
          cc_founder_team_quality?: number | null
          cc_intellectual_property?: number | null
          cc_product_market_fit?: number | null
          cc_recurring_revenue_ratio?: number | null
          cc_regulatory_momentum?: number | null
          cc_strategic_partnerships?: number | null
          cc_supply_chain_stability?: number | null
          cc_tech_replacement_risk?: number | null
          cohort_startup_id?: string | null
          company_coefficient?: number | null
          company_id?: string
          core_score?: number | null
          created_at?: string | null
          id?: string
          market_ems_score?: number | null
          notes?: string | null
          primary_market?: string | null
          scored_at?: string | null
          scored_by?: string | null
          startup_score?: number | null
          traction_score?: number | null
          ts_retention_rate?: number | null
          ts_revenue_growth?: number | null
          ts_sales_cycle_days?: number | null
          ts_stage?: string | null
          ts_user_pilot_count?: number | null
          updated_at?: string | null
          weight_alpha?: number | null
          weight_beta?: number | null
          weight_gamma?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "startup_scores_cohort_startup_id_fkey"
            columns: ["cohort_startup_id"]
            isOneToOne: false
            referencedRelation: "cohort_startups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "startup_scores_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_overages: {
        Row: {
          amount_cents: number
          created_at: string | null
          gb_charged: number
          id: string
          stripe_invoice_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string | null
          gb_charged: number
          id?: string
          stripe_invoice_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string | null
          gb_charged?: number
          id?: string
          stripe_invoice_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      student_internship_tasks: {
        Row: {
          application_id: string
          completed: boolean | null
          completed_at: string | null
          created_at: string | null
          id: string
          notes: string | null
          student_id: string
          task_id: string
          time_spent_hours: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          student_id: string
          task_id: string
          time_spent_hours?: number | null
          updated_at?: string | null
        }
        Update: {
          application_id?: string
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          student_id?: string
          task_id?: string
          time_spent_hours?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_internship_tasks_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "internship_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_internship_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "internship_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      student_job_tasks: {
        Row: {
          application_id: string
          completed: boolean | null
          completed_at: string | null
          created_at: string | null
          id: string
          notes: string | null
          student_id: string | null
          task_id: string
          time_spent_hours: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          student_id?: string | null
          task_id: string
          time_spent_hours?: number | null
          updated_at?: string | null
        }
        Update: {
          application_id?: string
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          student_id?: string | null
          task_id?: string
          time_spent_hours?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_job_tasks_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_job_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "job_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profiles: {
        Row: {
          created_at: string | null
          graduation_year: number | null
          id: string
          interests: string[] | null
          last_activity_date: string | null
          learning_streak_days: number | null
          major: string | null
          skills: string[] | null
          total_certificates: number | null
          total_courses_completed: number | null
          university: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          graduation_year?: number | null
          id?: string
          interests?: string[] | null
          last_activity_date?: string | null
          learning_streak_days?: number | null
          major?: string | null
          skills?: string[] | null
          total_certificates?: number | null
          total_courses_completed?: number | null
          university?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          graduation_year?: number | null
          id?: string
          interests?: string[] | null
          last_activity_date?: string | null
          learning_streak_days?: number | null
          major?: string | null
          skills?: string[] | null
          total_certificates?: number | null
          total_courses_completed?: number | null
          university?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      study_group_files: {
        Row: {
          created_at: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          group_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_group_files_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      study_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      study_group_messages: {
        Row: {
          content: string
          created_at: string | null
          group_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      study_groups: {
        Row: {
          banner_url: string | null
          category: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_public: boolean | null
          max_members: number | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          category: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          max_members?: number | null
          name: string
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          category?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          max_members?: number | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_plan_config: {
        Row: {
          created_at: string
          currency: string
          entitlements: NonNullable<Json>
          id: string
          is_active: boolean
          key: string
          monthly_price_cents: number
          name: string
          stripe_monthly_price_id: string | null
          stripe_monthly_product_id: string | null
          stripe_yearly_price_id: string | null
          stripe_yearly_product_id: string | null
          updated_at: string
          yearly_price_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          entitlements?: NonNullable<Json>
          id?: string
          is_active?: boolean
          key: string
          monthly_price_cents?: number
          name: string
          stripe_monthly_price_id?: string | null
          stripe_monthly_product_id?: string | null
          stripe_yearly_price_id?: string | null
          stripe_yearly_product_id?: string | null
          updated_at?: string
          yearly_price_cents?: number
        }
        Update: {
          created_at?: string
          currency?: string
          entitlements?: NonNullable<Json>
          id?: string
          is_active?: boolean
          key?: string
          monthly_price_cents?: number
          name?: string
          stripe_monthly_price_id?: string | null
          stripe_monthly_product_id?: string | null
          stripe_yearly_price_id?: string | null
          stripe_yearly_product_id?: string | null
          updated_at?: string
          yearly_price_cents?: number
        }
        Relationships: []
      }
      user_ai_credits: {
        Row: {
          balance: number
          bonus_claimed: boolean
          created_at: string
          free_balance: number
          id: string
          last_daily_grant: string
          last_plan_period_end: string | null
          paid_spent: number
          plan: string
          plan_credits_monthly: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          bonus_claimed?: boolean
          created_at?: string
          free_balance?: number
          id?: string
          last_daily_grant?: string
          last_plan_period_end?: string | null
          paid_spent?: number
          plan?: string
          plan_credits_monthly?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          bonus_claimed?: boolean
          created_at?: string
          free_balance?: number
          id?: string
          last_daily_grant?: string
          last_plan_period_end?: string | null
          paid_spent?: number
          plan?: string
          plan_credits_monthly?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_credentials: {
        Row: {
          created_at: string
          id: string
          label: string
          secret_ciphertext: string
          secret_iv: string
          site_url: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          secret_ciphertext: string
          secret_iv: string
          site_url?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          secret_ciphertext?: string
          secret_iv?: string
          site_url?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      user_goals: {
        Row: {
          created_at: string | null
          goal_id: string
          goal_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          goal_id: string
          goal_type?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          goal_id?: string
          goal_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_integrations: {
        Row: {
          access_token: string | null
          account_label: string | null
          created_at: string
          expires_at: string | null
          id: string
          metadata: NonNullable<Json>
          provider_id: string
          refresh_token: string | null
          scopes: string[]
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          account_label?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          provider_id: string
          refresh_token?: string | null
          scopes?: string[]
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          account_label?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          provider_id?: string
          refresh_token?: string | null
          scopes?: string[]
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_integrations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "integration_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_live_products: {
        Row: {
          created_at: string
          id: string
          image: string
          name: string
          price: number
          tag: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image?: string
          name: string
          price?: number
          tag?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image?: string
          name?: string
          price?: number
          tag?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_storage_usage: {
        Row: {
          created_at: string | null
          id: string
          last_calculated_at: string | null
          plan_limit_bytes: number | null
          storage_plan: string | null
          total_bytes_used: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          last_calculated_at?: string | null
          plan_limit_bytes?: number | null
          storage_plan?: string | null
          total_bytes_used?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_calculated_at?: string | null
          plan_limit_bytes?: number | null
          storage_plan?: string | null
          total_bytes_used?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          price_id: string
          product_id: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          price_id: string
          product_id: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          price_id?: string
          product_id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vc_introduction_requests: {
        Row: {
          admin_notes: string | null
          arr_amount: number | null
          company_name: string | null
          created_at: string | null
          id: string
          industry: string | null
          introduction_date: string | null
          status: string
          updated_at: string | null
          user_id: string
          vc_firm_name: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          arr_amount?: number | null
          company_name?: string | null
          created_at?: string | null
          id?: string
          industry?: string | null
          introduction_date?: string | null
          status?: string
          updated_at?: string | null
          user_id: string
          vc_firm_name?: string | null
        }
        Update: {
          admin_notes?: string | null
          arr_amount?: number | null
          company_name?: string | null
          created_at?: string | null
          id?: string
          industry?: string | null
          introduction_date?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string
          vc_firm_name?: string | null
        }
        Relationships: []
      }
      vc_match_marks: {
        Row: {
          company_id: string
          created_at: string
          network_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          network_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          network_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vc_match_marks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      vc_network_matches: {
        Row: {
          company_id: string
          created_at: string
          fit: string
          id: string
          network_id: string
          reasons: NonNullable<Json>
          signals: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          fit: string
          id?: string
          network_id: string
          reasons?: NonNullable<Json>
          signals?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          fit?: string
          id?: string
          network_id?: string
          reasons?: NonNullable<Json>
          signals?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vc_network_matches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      venezuela_rebuild_donations: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          donor_email: string | null
          donor_name: string
          donor_user_id: string | null
          id: string
          message: string | null
          net_amount_cents: number
          platform_fee_cents: number
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          donor_email?: string | null
          donor_name: string
          donor_user_id?: string | null
          id?: string
          message?: string | null
          net_amount_cents?: number
          platform_fee_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          donor_email?: string | null
          donor_name?: string
          donor_user_id?: string | null
          id?: string
          message?: string | null
          net_amount_cents?: number
          platform_fee_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "venezuela_rebuild_donations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      village_elections: {
        Row: {
          concluded_at: string | null
          created_at: string | null
          id: string
          room_id: string
          started_at: string | null
          status: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          concluded_at?: string | null
          created_at?: string | null
          id?: string
          room_id: string
          started_at?: string | null
          status?: string
          winner_id?: string | null
        }
        Update: {
          concluded_at?: string | null
          created_at?: string | null
          id?: string
          room_id?: string
          started_at?: string | null
          status?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "village_elections_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      village_marketplace: {
        Row: {
          asking_price_cents: number
          buyer_id: string | null
          created_at: string | null
          description: string | null
          id: string
          platform_cut_percent: number | null
          room_id: string
          seller_id: string
          sold_at: string | null
          status: string | null
          stripe_session_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          asking_price_cents: number
          buyer_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          platform_cut_percent?: number | null
          room_id: string
          seller_id: string
          sold_at?: string | null
          status?: string | null
          stripe_session_id?: string | null
          updated_at?: string | null
        }
        Update: {
          asking_price_cents?: number
          buyer_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          platform_cut_percent?: number | null
          room_id?: string
          seller_id?: string
          sold_at?: string | null
          status?: string | null
          stripe_session_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "village_marketplace_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      village_member_payments: {
        Row: {
          amount_cents: number
          created_at: string | null
          id: string
          paid_at: string | null
          payment_status: string | null
          room_id: string
          stripe_session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string | null
          id?: string
          paid_at?: string | null
          payment_status?: string | null
          room_id: string
          stripe_session_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string | null
          id?: string
          paid_at?: string | null
          payment_status?: string | null
          room_id?: string
          stripe_session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_member_payments_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      village_purchases: {
        Row: {
          api_cost_multiplier: number
          base_fee_cents: number
          completed_at: string | null
          created_at: string
          id: string
          payment_status: string
          room_id: string | null
          stripe_payment_intent: string | null
          stripe_session_id: string | null
          total_paid_cents: number | null
          user_id: string
          village_type: Database["public"]["Enums"]["village_type"]
        }
        ComputedFields: never
        Insert: {
          api_cost_multiplier?: number
          base_fee_cents?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          payment_status?: string
          room_id?: string | null
          stripe_payment_intent?: string | null
          stripe_session_id?: string | null
          total_paid_cents?: number | null
          user_id: string
          village_type: Database["public"]["Enums"]["village_type"]
        }
        Update: {
          api_cost_multiplier?: number
          base_fee_cents?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          payment_status?: string
          room_id?: string | null
          stripe_payment_intent?: string | null
          stripe_session_id?: string | null
          total_paid_cents?: number | null
          user_id?: string
          village_type?: Database["public"]["Enums"]["village_type"]
        }
        Relationships: [
          {
            foreignKeyName: "village_purchases_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      village_sale_votes: {
        Row: {
          created_at: string | null
          id: string
          room_id: string
          vote: boolean
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          room_id: string
          vote: boolean
          voter_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          room_id?: string
          vote?: boolean
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_sale_votes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      village_staff: {
        Row: {
          appointed_by: string
          created_at: string | null
          id: string
          role: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointed_by: string
          created_at?: string | null
          id?: string
          role?: string
          room_id: string
          user_id: string
        }
        Update: {
          appointed_by?: string
          created_at?: string | null
          id?: string
          role?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_staff_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      village_votes: {
        Row: {
          candidate_id: string
          created_at: string | null
          election_id: string
          id: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string | null
          election_id: string
          id?: string
          voter_id: string
        }
        Update: {
          candidate_id?: string
          created_at?: string | null
          election_id?: string
          id?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_votes_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "village_elections"
            referencedColumns: ["id"]
          },
        ]
      }
      website_visitor_log: {
        Row: {
          entered_at: string
          id: string
          last_seen_at: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          entered_at?: string
          id?: string
          last_seen_at?: string
          session_id: string
        }
        Update: {
          entered_at?: string
          id?: string
          last_seen_at?: string
          session_id?: string
        }
        Relationships: []
      }
      weekly_funding_news: {
        Row: {
          amount_text: string | null
          created_at: string
          id: string
          image_url: string | null
          investors: string | null
          published_at: string | null
          round_type: string | null
          source_site: string | null
          source_url: string
          startup_name: string | null
          summary: string | null
          title: string
          updated_at: string
          week_of: string
        }
        ComputedFields: never
        Insert: {
          amount_text?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          investors?: string | null
          published_at?: string | null
          round_type?: string | null
          source_site?: string | null
          source_url: string
          startup_name?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          week_of?: string
        }
        Update: {
          amount_text?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          investors?: string | null
          published_at?: string | null
          round_type?: string | null
          source_site?: string | null
          source_url?: string
          startup_name?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          week_of?: string
        }
        Relationships: []
      }
    }
    Views: {
      corporate_partners_public: {
        Row: {
          company_name: string | null
          company_size: string | null
          company_website: string | null
          created_at: string | null
          id: string | null
          is_featured: boolean | null
          logo_url: string | null
          partnership_interests: string[] | null
          partnership_type: string | null
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          company_size?: string | null
          company_website?: string | null
          created_at?: string | null
          id?: string | null
          is_featured?: boolean | null
          logo_url?: string | null
          partnership_interests?: string[] | null
          partnership_type?: string | null
        }
        Update: {
          company_name?: string | null
          company_size?: string | null
          company_website?: string | null
          created_at?: string | null
          id?: string | null
          is_featured?: boolean | null
          logo_url?: string | null
          partnership_interests?: string[] | null
          partnership_type?: string | null
        }
        Relationships: []
      }
      hot_deals_votes_public: {
        Row: {
          created_at: string | null
          id: string | null
          rating: number | null
          startup_id: string | null
          vote_code: string | null
          voter_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          rating?: number | null
          startup_id?: string | null
          vote_code?: string | null
          voter_name?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          rating?: number | null
          startup_id?: string | null
          vote_code?: string | null
          voter_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hot_deals_votes_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "hot_deals_invited_startups"
            referencedColumns: ["id"]
          },
        ]
      }
      prediction_vote_stats: {
        Row: {
          forecaster_count: number | null
          question_id: string | null
          total_staked: number | null
          vote_count: number | null
          weighted_probability: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          email: string | null
          followers_count: number | null
          following_count: number | null
          full_name: string | null
          id: string | null
          industry: string | null
          is_official_mentor: boolean | null
          is_online: boolean | null
          last_profile_update: string | null
          last_seen: string | null
          linkedin_url: string | null
          location: string | null
          profile_views_count: number | null
          resume_url: string | null
          update_count: number | null
          updated_at: string | null
          user_id: string | null
          venezuela_rebuild: boolean | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string | null
          id?: string | null
          industry?: string | null
          is_official_mentor?: boolean | null
          is_online?: boolean | null
          last_profile_update?: string | null
          last_seen?: string | null
          linkedin_url?: string | null
          location?: string | null
          profile_views_count?: number | null
          resume_url?: string | null
          update_count?: number | null
          updated_at?: string | null
          user_id?: string | null
          venezuela_rebuild?: boolean | null
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string | null
          id?: string | null
          industry?: string | null
          is_official_mentor?: boolean | null
          is_online?: boolean | null
          last_profile_update?: string | null
          last_seen?: string | null
          linkedin_url?: string | null
          location?: string | null
          profile_views_count?: number | null
          resume_url?: string | null
          update_count?: number | null
          updated_at?: string | null
          user_id?: string | null
          venezuela_rebuild?: boolean | null
          website?: string | null
        }
        Relationships: []
      }
      venezuela_rebuild_donations_public: {
        Row: {
          amount_cents: number | null
          company_id: string | null
          created_at: string | null
          donor_name: string | null
          id: string | null
          message: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          company_id?: string | null
          created_at?: string | null
          donor_name?: string | null
          id?: string | null
          message?: string | null
        }
        Update: {
          amount_cents?: number | null
          company_id?: string | null
          created_at?: string | null
          donor_name?: string | null
          id?: string | null
          message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venezuela_rebuild_donations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_platform_analytics: {
        Args: { p_from: string; p_to: string; p_tz?: string }
        Returns: Json
      }
      ai_credits_consume: {
        Args: { _amount: number; _reason: string; _user_id: string }
        Returns: number
      }
      ai_credits_grant: {
        Args: {
          _amount: number
          _reason: string
          _ref: string
          _user_id: string
        }
        Returns: boolean
      }
      ai_credits_sync: { Args: { _user_id: string }; Returns: number }
      assign_user_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_email: string
        }
        Returns: undefined
      }
      automation_edge_ping: {
        Args: { _function_name: string }
        Returns: undefined
      }
      can_see_profile_contact: { Args: { _owner: string }; Returns: boolean }
      can_view_data_room: { Args: Record<PropertyKey, never>; Returns: boolean }
      check_and_grant_official_status: {
        Args: { p_user_id: string }
        Returns: Json
      }
      cleanup_old_cursors: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_stale_online_status: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      company_journey_step:
        | {
            Args: { p_stage: Database["public"]["Enums"]["company_stage"] }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.company_journey_step(p_stage => text), public.company_journey_step(p_stage => company_stage). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { p_stage: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.company_journey_step(p_stage => text), public.company_journey_step(p_stage => company_stage). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      complete_sign_contract_by_token: {
        Args: {
          _content_html: string
          _editor_email?: string
          _editor_name: string
          _token: string
        }
        Returns: string
      }
      confirm_emergency_resource: {
        Args: { _resource_id: string }
        Returns: number
      }
      consume_genius_turn: {
        Args: {
          _input_tokens?: number
          _output_tokens?: number
          _user_id: string
        }
        Returns: Json
      }
      create_account_link_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      event_registration_count: {
        Args: { p_event_id: string }
        Returns: number
      }
      event_registration_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          event_id: string
          total: number
        }[]
      }
      expire_past_grants: { Args: Record<PropertyKey, never>; Returns: number }
      get_account_groups: {
        Args: { user_ids: string[] }
        Returns: {
          group_id: string
          user_id: string
        }[]
      }
      get_corporate_partners_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_name: string
          company_size: string | null
          company_website: string | null
          contact_email: string
          contact_name: string
          contact_phone: string | null
          created_at: string
          id: string
          is_featured: boolean | null
          logo_url: string | null
          message: string | null
          notes: string | null
          partnership_interests: string[] | null
          partnership_type: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "corporate_partners"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_intern_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          email: string
          expires_at: string
          full_name: string
          id: string
          status: string
        }[]
      }
      get_lightpaper_share_link_by_token: {
        Args: { _token: string }
        Returns: {
          access_type: string
          created_at: string
          expires_at: string
          id: string
          password_protected: boolean
          project_id: string
          share_token: string
          view_count: number
        }[]
      }
      get_my_linked_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          is_current: boolean
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }[]
      }
      get_official_mentor_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          email: string
          expires_at: string
          id: string
          status: string
        }[]
      }
      get_sign_document_by_token: {
        Args: { _token: string }
        Returns: {
          access_mode: string
          content_html: string
          created_at: string
          file_url: string
          id: string
          signer_message: string
          source_type: string
          status: string
          title: string
          updated_at: string
        }[]
      }
      get_sign_document_ledger: {
        Args: { _token: string }
        Returns: {
          action: string
          chars_delta: number
          created_at: string
          editor_name: string
          id: string
          summary: string
        }[]
      }
      get_sign_signatures_by_token: {
        Args: { _token: string }
        Returns: {
          field_index: number
          id: string
          note: string
          signature_data: string
          signed_at: string
          signer_name: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_roles_batch: {
        Args: { user_ids: string[] }
        Returns: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }[]
      }
      grant_blockers: {
        Args: {
          p_company: Omit<
            Database["public"]["Tables"]["companies"]["Row"],
            Database["public"]["Tables"]["companies"]["ComputedFields"]
          >
          p_resource: Omit<
            Database["public"]["Tables"]["resources"]["Row"],
            Database["public"]["Tables"]["resources"]["ComputedFields"]
          >
        }
        Returns: string[]
      }
      has_earth_intelligence_bonus: {
        Args: { _user_id: string }
        Returns: boolean
      }
      has_membership_access: { Args: { _user_id: string }; Returns: boolean }
      has_net_group_invite: {
        Args: { _group: string; _user: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_session_stats: {
        Args: { p_session_id: string; p_size_bytes: number }
        Returns: undefined
      }
      increment_storage_usage: {
        Args: { p_bytes: number; p_user_id: string }
        Returns: undefined
      }
      is_live_room_participant: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      is_main_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_net_group_admin: {
        Args: { _group: string; _user: string }
        Returns: boolean
      }
      is_net_group_member: {
        Args: { _group: string; _user: string }
        Returns: boolean
      }
      is_net_group_public: { Args: { _group: string }; Returns: boolean }
      match_startup_to_grants: {
        Args: { p_company_id: string; p_limit?: number }
        Returns: {
          amount_max_usd: number
          amount_text: string
          city: string
          country: string
          deadline: string
          eligible: boolean
          grant_status: string
          is_rolling: boolean
          latitude: number
          longitude: number
          missing: Json
          reasons: Json
          resource_id: string
          score: number
          title: string
          unlocked: boolean
          website_url: string
        }[]
      }
      profile_contact_email: { Args: { _owner: string }; Returns: string }
      profile_contact_resume: { Args: { _owner: string }; Returns: string }
      recompute_all_grant_matches: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      recompute_grant_matches: {
        Args: { p_company_id: string }
        Returns: number
      }
      redeem_account_link_code: { Args: { _code: string }; Returns: boolean }
      save_sign_document_by_token: {
        Args: {
          _content_html: string
          _editor_email?: string
          _editor_name: string
          _summary?: string
          _token: string
        }
        Returns: string
      }
      score_grant_for_company: {
        Args: {
          p_company: Omit<
            Database["public"]["Tables"]["companies"]["Row"],
            Database["public"]["Tables"]["companies"]["ComputedFields"]
          >
          p_resource: Omit<
            Database["public"]["Tables"]["resources"]["Row"],
            Database["public"]["Tables"]["resources"]["ComputedFields"]
          >
        }
        Returns: {
          reasons: Json
          score: number
        }[]
      }
      search_lightpaper_projects: {
        Args: { search_query: string; user_id_param: string }
        Returns: {
          content: Json
          id: string
          last_accessed_at: string
          project_type: string
          rank: number
          title: string
          updated_at: string
        }[]
      }
      send_notification_email: {
        Args: {
          actor_avatar_url?: string
          actor_name?: string
          actor_role?: string
          notification_message: string
          notification_title: string
          notification_type: string
          recipient_name?: string
          user_email: string
        }
        Returns: undefined
      }
      submit_sign_signature:
        | {
            Args: {
              _note?: string
              _signature_data: string
              _signer_email: string
              _signer_name: string
              _token: string
            }
            Returns: string
          }
        | {
            Args: {
              _field_index?: number
              _note?: string
              _signature_data: string
              _signer_email: string
              _signer_name: string
              _token: string
            }
            Returns: string
          }
      toggle_guest_blog_like: {
        Args: { _guest_identifier: string; _post_id: string }
        Returns: boolean
      }
      unlink_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      update_user_online_status: {
        Args: { p_is_online: boolean; p_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "startup"
        | "investor"
        | "mentor"
        | "advisor"
        | "student"
        | "accelerator"
        | "admin"
        | "member"
      company_stage: "idea" | "prototype" | "mvp" | "growth" | "scale"
      job_category: "full-time" | "part-time" | "contract" | "internship"
      lightpaper_project_type:
        | "document"
        | "spreadsheet"
        | "presentation"
        | "pdf"
        | "sign"
      post_type:
        | "update"
        | "milestone"
        | "internship"
        | "resource"
        | "announcement"
        | "short"
        | "event"
        | "journey_completion"
        | "cohort"
        | "live_room"
      village_type: "democratic_republic" | "merchant_village"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "startup",
        "investor",
        "mentor",
        "advisor",
        "student",
        "accelerator",
        "admin",
        "member",
      ],
      company_stage: ["idea", "prototype", "mvp", "growth", "scale"],
      job_category: ["full-time", "part-time", "contract", "internship"],
      lightpaper_project_type: [
        "document",
        "spreadsheet",
        "presentation",
        "pdf",
        "sign",
      ],
      post_type: [
        "update",
        "milestone",
        "internship",
        "resource",
        "announcement",
        "short",
        "event",
        "journey_completion",
        "cohort",
        "live_room",
      ],
      village_type: ["democratic_republic", "merchant_village"],
    },
  },
} as const
