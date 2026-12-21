export type Role = "member" | "admin" | "manager";
export type Gender = "male" | "female";

export interface User {
  id: number;
  full_name: string;
  phone: string;
  gender: Gender;
  role: Role;
  photo_url: string | null;
  created_at: string;
}

export interface MemberRow extends User { attended_8wk: number }

export interface AuthResponse { token: string; user: User }

export interface Video {
  id: number; title: string; service_date: string; preacher: string;
  youtube_id: string; thumbnail_url: string; created_at: string;
}

export interface Photo { id: number; caption: string; url: string; posted_by: string; created_at: string }

export interface Announcement {
  id: number; title: string; body: string; author: string; created_at: string; read: boolean;
  /** Set for a voice message: the recording to play. */
  audio_url?: string | null;
}

export interface ChurchSettings {
  church_lat: number; church_lng: number; radius_m: number; start_time: string; end_time: string;
}

export interface Week { date: string; male: number; female: number; total: number }

export interface TodayPerson {
  user_id: number; full_name: string; photo_url: string | null; checked_in_at: string; distance_m: number;
}

export interface Today {
  date: string; males: TodayPerson[]; females: TodayPerson[];
  male_count: number; female_count: number; total: number;
}

export interface ActivityItem { kind: string; text: string; created_at: string }

export interface DeletedItem {
  kind: "user" | "video" | "announcement" | "photo"; id: number; label: string; deleted_at: string; restore_until: string;
}
