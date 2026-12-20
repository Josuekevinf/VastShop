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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          initiator_id: string
          last_message_at: string
          listing_id: string | null
          project_id: string | null
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          initiator_id: string
          last_message_at?: string
          listing_id?: string | null
          project_id?: string | null
          recipient_id: string
        }
        Update: {
          created_at?: string
          id?: string
          initiator_id?: string
          last_message_at?: string
          listing_id?: string | null
          project_id?: string | null
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          listing_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      identity_verifications: {
        Row: {
          doc_type: string | null
          id_back_path: string | null
          id_front_path: string | null
          location_plan_path: string | null
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          selfie_path: string | null
          status: Database["public"]["Enums"]["kyc_status"]
          submitted_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          doc_type?: string | null
          id_back_path?: string | null
          id_front_path?: string | null
          location_plan_path?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path?: string | null
          status?: Database["public"]["Enums"]["kyc_status"]
          submitted_at?: string | null
          user_id: string
        }
        Update: {
          doc_type?: string | null
          id_back_path?: string | null
          id_front_path?: string | null
          location_plan_path?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path?: string | null
          status?: Database["public"]["Enums"]["kyc_status"]
          submitted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "identity_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kyc_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      listings: {
        Row: {
          category_id: string
          city: string
          condition: string | null
          contact_modes: string[]
          contact_phone: string | null
          contacts_count: number
          created_at: string
          description: string
          district: string
          expires_at: string
          featured_until: string | null
          id: string
          is_featured: boolean
          moderation_hidden: boolean
          photos: string[]
          price: number | null
          price_mode: string
          seller_id: string
          status: Database["public"]["Enums"]["listing_status"]
          title: string
          type: Database["public"]["Enums"]["listing_type"]
          updated_at: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          city: string
          condition?: string | null
          contact_modes?: string[]
          contact_phone?: string | null
          contacts_count?: number
          created_at?: string
          description: string
          district?: string
          expires_at?: string
          featured_until?: string | null
          id?: string
          is_featured?: boolean
          moderation_hidden?: boolean
          photos: string[]
          price?: number | null
          price_mode?: string
          seller_id: string
          status?: Database["public"]["Enums"]["listing_status"]
          title: string
          type: Database["public"]["Enums"]["listing_type"]
          updated_at?: string
          views_count?: number
        }
        Update: {
          category_id?: string
          city?: string
          condition?: string | null
          contact_modes?: string[]
          contact_phone?: string | null
          contacts_count?: number
          created_at?: string
          description?: string
          district?: string
          expires_at?: string
          featured_until?: string | null
          id?: string
          is_featured?: boolean
          moderation_hidden?: boolean
          photos?: string[]
          price?: number | null
          price_mode?: string
          seller_id?: string
          status?: Database["public"]["Enums"]["listing_status"]
          title?: string
          type?: Database["public"]["Enums"]["listing_type"]
          updated_at?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      nda_acceptances: {
        Row: {
          accepted_at: string
          id: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          project_id: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nda_acceptances_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nda_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          consent_at: string | null
          first_name: string
          last_name: string
          phone: string
          show_whatsapp: boolean
          updated_at: string
          user_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          first_name?: string
          last_name?: string
          phone?: string
          show_whatsapp?: boolean
          updated_at?: string
          user_id: string
          whatsapp?: string
        }
        Update: {
          consent_at?: string | null
          first_name?: string
          last_name?: string
          phone?: string
          show_whatsapp?: boolean
          updated_at?: string
          user_id?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          city: string
          country: string
          created_at: string
          display_name: string
          id: string
          is_banned: boolean
          is_demo: boolean
          is_suspended: boolean
          is_verified: boolean
          subscription_tier: string
          updated_at: string
          whatsapp_public: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string
          country?: string
          created_at?: string
          display_name?: string
          id: string
          is_banned?: boolean
          is_demo?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          subscription_tier?: string
          updated_at?: string
          whatsapp_public?: string | null
        }
        Update: {
          city?: string
          country?: string
          created_at?: string
          display_name?: string
          id?: string
          is_banned?: boolean
          is_demo?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          subscription_tier?: string
          updated_at?: string
          whatsapp_public?: string | null
        }
        Relationships: []
      }
      project_details: {
        Row: {
          business_model: string
          business_plan_path: string | null
          financials: string
          legal_form: string
          market: string
          pitch_url: string | null
          project_id: string
          rccm: string
          updated_at: string
          use_of_funds: string
        }
        ComputedFields: never
        Insert: {
          business_model?: string
          business_plan_path?: string | null
          financials?: string
          legal_form?: string
          market?: string
          pitch_url?: string | null
          project_id: string
          rccm?: string
          updated_at?: string
          use_of_funds?: string
        }
        Update: {
          business_model?: string
          business_plan_path?: string | null
          financials?: string
          legal_form?: string
          market?: string
          pitch_url?: string | null
          project_id?: string
          rccm?: string
          updated_at?: string
          use_of_funds?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_details_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_downloads: {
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
            foreignKeyName: "project_downloads_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_follows: {
        Row: {
          created_at: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_follows_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          amount_sought: number | null
          city: string
          contacts_count: number
          counterpart_note: string
          counterpart_type: string
          created_at: string
          downloads_count: number
          equity_percent: number | null
          featured_until: string | null
          id: string
          image_url: string | null
          is_featured: boolean
          moderation_hidden: boolean
          name: string
          owner_id: string
          published_at: string | null
          sector_id: string | null
          stage: Database["public"]["Enums"]["project_stage"]
          status: Database["public"]["Enums"]["project_status"]
          status_reason: string | null
          submitted_at: string | null
          summary: string
          team: string
          updated_at: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          amount_sought?: number | null
          city?: string
          contacts_count?: number
          counterpart_note?: string
          counterpart_type?: string
          created_at?: string
          downloads_count?: number
          equity_percent?: number | null
          featured_until?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          moderation_hidden?: boolean
          name: string
          owner_id: string
          published_at?: string | null
          sector_id?: string | null
          stage?: Database["public"]["Enums"]["project_stage"]
          status?: Database["public"]["Enums"]["project_status"]
          status_reason?: string | null
          submitted_at?: string | null
          summary?: string
          team?: string
          updated_at?: string
          views_count?: number
        }
        Update: {
          amount_sought?: number | null
          city?: string
          contacts_count?: number
          counterpart_note?: string
          counterpart_type?: string
          created_at?: string
          downloads_count?: number
          equity_percent?: number | null
          featured_until?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          moderation_hidden?: boolean
          name?: string
          owner_id?: string
          published_at?: string | null
          sector_id?: string | null
          stage?: Database["public"]["Enums"]["project_stage"]
          status?: Database["public"]["Enums"]["project_status"]
          status_reason?: string | null
          submitted_at?: string | null
          summary?: string
          team?: string
          updated_at?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "sectors"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          admin_note: string | null
          created_at: string
          details: string
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          details?: string
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sectors: {
        Row: {
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_open_kyc: { Args: { _user_id: string }; Returns: Json }
      admin_review_project: {
        Args: { _decision: Database["public"]["Enums"]["project_status"]; _project_id: string; _reason: string }
        Returns: undefined
      }
      close_project: { Args: { _project_id: string }; Returns: undefined }
      drop_role: { Args: { _role: Database["public"]["Enums"]["app_role"] }; Returns: undefined }
      unread_count: { Args: Record<PropertyKey, never>; Returns: number }
      admin_review_kyc: {
        Args: {
          _decision: Database["public"]["Enums"]["kyc_status"]
          _reason: string
          _user_id: string
        }
        Returns: undefined
      }
      admin_set_user_status: {
        Args: { _banned: boolean; _suspended: boolean; _user_id: string }
        Returns: undefined
      }
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      can_act: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      can_read_plan_file: { Args: { _path: string }; Returns: boolean }
      can_send_message: { Args: { _conversation_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_untrusted: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_conversation_read: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      record_listing_contact: { Args: { _id: string }; Returns: undefined }
      record_view: { Args: { _id: string; _kind: string }; Returns: undefined }
      renew_listing: { Args: { _id: string }; Returns: undefined }
      request_plan_download: { Args: { _project_id: string }; Returns: string }
      request_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      start_conversation: {
        Args: { _listing_id: string; _project_id: string }
        Returns: string
      }
      submit_kyc: {
        Args: {
          _back: string
          _doc_type: string
          _front: string
          _plan: string
          _selfie: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "client"
        | "vendeur"
        | "porteur_projet"
        | "investisseur"
        | "admin"
      kyc_status:
        | "non_soumis"
        | "en_attente"
        | "valide"
        | "rejete"
        | "a_completer"
      listing_status: "active" | "suspendue" | "vendue"
      listing_type: "bien" | "service"
      project_stage: "idee" | "demarrage" | "en_activite" | "croissance"
      project_status:
        | "brouillon"
        | "en_validation"
        | "a_completer"
        | "publie"
        | "rejete"
        | "cloture"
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
        "client",
        "vendeur",
        "porteur_projet",
        "investisseur",
        "admin",
      ],
      kyc_status: [
        "non_soumis",
        "en_attente",
        "valide",
        "rejete",
        "a_completer",
      ],
      listing_status: ["active", "suspendue", "vendue"],
      listing_type: ["bien", "service"],
      project_stage: ["idee", "demarrage", "en_activite", "croissance"],
      project_status: [
        "brouillon",
        "en_validation",
        "a_completer",
        "publie",
        "rejete",
        "cloture",
      ],
    },
  },
} as const
