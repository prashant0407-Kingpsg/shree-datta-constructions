export type UserRole = 'admin' | 'staff';

export type EnquiryStatus = 'New' | 'Contacted' | 'In Progress' | 'Completed';

export type WhatsAppStatus = 'pending' | 'sent' | 'failed';

export type EnquirySource = 'website' | 'ai_assistant' | 'manual';

export type ProjectStatus = 'Planning' | 'Design' | 'Working Drawings' | 'Execution' | 'Completed';

export type PreferredLanguage = 'auto' | 'en' | 'hi' | 'mr';

export interface SafeUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRow extends SafeUser {
  password_hash: string;
}

export interface CustomerRow {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  location: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnquiryRow {
  id: string;
  customer_id: string | null;
  name: string;
  phone: string;
  email: string | null;
  project_type: string;
  message: string;
  status: EnquiryStatus;
  assigned_to: string | null;
  wa_status: WhatsAppStatus;
  source: EnquirySource;
  staff_notes: string;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectRow {
  id: string;
  customer_id: string | null;
  title: string;
  category: string;
  location: string;
  scope: string;
  description: string;
  image_url: string | null;
  status: ProjectStatus;
  assigned_engineer_id: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AiConversationRow {
  id: string;
  session_token: string;
  preferred_language: PreferredLanguage;
  visitor_name: string | null;
  visitor_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiMessageRow {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  model: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
