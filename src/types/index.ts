export type EnquiryStatus = 'New' | 'Contacted' | 'In Progress' | 'Completed';
export type WaStatus = 'pending' | 'sent' | 'failed';
export type UserRole = 'admin' | 'staff';
export type AiLanguage = 'auto' | 'en' | 'hi' | 'mr';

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

export interface StaffOption {
  id: string;
  full_name: string;
  role: string;
}

export interface EnquiryRecord {
  id: string;
  customer_id: string | null;
  name: string;
  phone: string;
  email: string | null;
  project_type: string;
  message: string;
  status: EnquiryStatus;
  assigned_to: string | null;
  assigned_to_name?: string | null;
  wa_status: WaStatus;
  source: 'website' | 'ai_assistant' | 'manual';
  staff_notes: string;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
  clientWhatsAppUrl?: string;
}

export interface EnquirySummary {
  total: number;
  newEnquiries: number;
  followUpsDueToday: number;
  overdueFollowUps: number;
  unassigned: number;
}

export interface CustomerRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  location: string;
  notes: string;
  enquiry_count: number;
  project_count: number;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  customer_id: string | null;
  customer_name?: string | null;
  title: string;
  category: string;
  location: string;
  scope: string;
  description: string;
  image_url: string | null;
  status: string;
  assigned_engineer_id: string | null;
  assigned_engineer_name?: string | null;
  is_published: boolean;
  created_at: string;
}

export interface PublicProject {
  id: string;
  title: string;
  category: string;
  location: string;
  scope: string;
  description: string;
  image_url: string | null;
  status: string;
}

export interface AdminStats {
  totals: {
    enquiries: number;
    newEnquiries: number;
    followUpsDueToday: number;
    overdueFollowUps: number;
    customers: number;
    projects: number;
    publishedProjects: number;
    users: number;
    activeUsers: number;
    aiConversations: number;
    aiMessages: number;
  };
  breakdowns: {
    enquiriesByStatus: Record<string, number>;
    projectsByStatus: Record<string, number>;
  };
}

export interface AuditLogRecord {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  category: string;
  title: string;
  location: string;
  scope: string;
  img: string;
  alt: string;
  description: string;
  featured?: boolean;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system-note' | 'error-note';
  content: string;
  linkUrl?: string;
  linkLabel?: string;
}
