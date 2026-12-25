import type { Money, TravelMode } from './domain';

export interface AdminBookingRow {
  bookingId: string;
  reference: string;
  mode: TravelMode;
  title: string;
  providerName: string;
  departsAt: string | null;
  subtotal: Money;
  fees: Money;
  paidAt: string | null;
  passengers: { fullName: string; seatLabel?: string | null }[];
  contact: { phoneE164: string; email?: string };
  payment: { method: string };
  total: Money;
  status: string;
  /** Paid after the seats were released: the customer is owed a refund. */
  refundDue?: boolean;
  createdAt: string;
}

export interface AdminOccurrenceRow {
  departedAt?: string | null;
  id: string;
  mode: TravelMode;
  title: string;
  departsAt: string;
  providerName: string;
  seatsSold: number;
  capacity: number;
  status: string;
  basePrice: Money;
}

export interface SchedulePage {
  occurrences: AdminOccurrenceRow[];
  total: number;
  pageSize: number;
  modeCounts: Partial<Record<TravelMode, number>>;
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email?: string;
  phoneE164?: string;
  role: string;
  bookingCount: number;
  createdAt: string;
}

export interface AdminStats {
  /** Platform-wide count: only the super admin gets it. */
  totalUsers?: number;
  totalBookings: number;
  totalRevenue: Money;
  upcomingOccurrences: number;
  bookingsByMode: { mode: TravelMode; count: number }[];
  recentBookings: AdminBookingRow[];
}

export interface CompanyRow {
  id: string;
  name: string;
  modes: TravelMode[];
  services?: number;
  bookings?: number;
  revenue?: Money;
}

export interface AdminDashboardData {
  /** Super admin: every company. Company console: the signed-in company. */
  companies: CompanyRow[];
  stats: AdminStats;
}
