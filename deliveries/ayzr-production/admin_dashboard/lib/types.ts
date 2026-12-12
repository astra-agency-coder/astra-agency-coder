export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ANALYST' | 'SUPPORT_AGENT' | 'USER';
  tier: 'FREE' | 'PRO' | 'VIP_GOLD';
  tierExpiresAt?: string | null;
  isBanned?: boolean;
  createdAt?: string;
  registrationsCount?: number;
}

export interface Signal {
  id: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  status: string;
  entryPrice: number;
  tp1Price: number;
  tp2Price: number | null;
  tp3Price: number | null;
  slPrice: number;
  breakEvenPrice: number | null;
  pipsResult: number;
  minTier: 'FREE' | 'PRO' | 'VIP_GOLD';
  analystNoteAr?: string | null;
  analystNoteEn?: string | null;
  publishedAt: string;
  analyst?: string;
  likes: number;
  registrations: number;
  likesBoostOffset?: number;
  registrationsBoostOffset?: number;
}

export interface SignalUpdate {
  id: string;
  eventType: string;
  messageAr: string;
  messageEn: string;
  createdAt: string;
  analystName?: string;
}

export interface Broadcast {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  category: string;
  analystName: string;
  createdAt: string;
  fires: number;
  likes: number;
  myReaction?: string | null;
}

export interface Banner {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr?: string | null;
  subtitleEn?: string | null;
  ctaTextAr?: string | null;
  ctaTextEn?: string | null;
  actionUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
}

export interface DailyReport {
  id: string;
  reportDate: string;
  summaryAr: string;
  summaryEn: string;
  supportLevels?: string | null;
  resistanceLevels?: string | null;
  outlookAr?: string | null;
  outlookEn?: string | null;
  pdfUrl?: string | null;
  createdAt?: string;
}

export interface Ticket {
  id: string;
  subject: string;
  status: string;
  priorityWeight: number;
  user: { id: string; fullName: string; email: string; tier: string };
  lastMessage: { messageText: string; createdAt: string; senderId: string } | null;
  messageCount: number;
  lastMessageAt: string;
  createdAt: string;
}

export interface TicketMessage {
  id: string;
  messageText: string;
  createdAt: string;
  sender: { id: string; fullName: string; role: string };
}

export interface Overview {
  users: number;
  vipGoldUsers: number;
  signals: number;
  activeSignals: number;
  openTickets: number;
  broadcasts: number;
  reports: number;
}

export interface AuthSession {
  accessToken: string;
  user: AdminUser;
}
