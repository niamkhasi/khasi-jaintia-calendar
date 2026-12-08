export type NameMode = 'Dual' | 'Khasi' | 'Jaintia';

export interface MarketDay {
  index: number;
  khasi: string;
  pnar: string;
  khasiMeaning?: string;
  pnarMeaning?: string;
  significance: string;
  majorLocations: string;
  activities: string;
}

export type HolidayCategory = 'state' | 'national' | 'cultural' | 'religious' | 'international';

export interface Holiday {
  id: string;
  name: string;
  khasiName?: string;
  day: number;
  month: number; // 0-indexed (0 = January)
  year?: number; // Specific Gregorian year, or 0 / undefined for recurring
  isFixed: boolean;
  type: HolidayCategory | 'user_paid';
  description: string;
  wishKhasi?: string;
  wishEnglish?: string;
  badge?: '1Y' | '∞';
  userEmail?: string;
  userId?: string;
  createdAt?: string;
  isUserPaid?: boolean;
  expiryDate?: string;
  orderId?: string;
  isPrivateDeviceOnly?: boolean;
  privateNoteId?: string;
  privateCategory?: DayNote['category'];
  privateNotify?: boolean;
}

export interface AllHolidayItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: 'temp' | 'perm';
  category?: HolidayCategory;
  userEmail: string;
  userName?: string;
  userPhoto?: string;
  userId?: string;
  createdAt: string;
  status: 'active' | 'pending' | 'approved' | 'denied' | 'expired' | 'deleted';
  expiryDate?: string; // YYYY-MM-DD (for temp: date + 1 year) or 'forever'
  orderId?: string;
  wish?: string;
  wishKhasi?: string;
  wishEnglish?: string;
}

export interface HolidayReport {
  id?: string;
  holidayId: string;
  holidayTitle: string;
  reason: string;
  reporterEmail: string;
  createdAt: string;
  status?: 'pending' | 'reviewed' | 'dismissed';
}

export interface BillingProduct {
  productId: 'temporary_holiday' | 'permanent_holiday' | 'temp_holiday_1year' | 'permanent_holiday_forever';
  title: string;
  price: string;
  currency: string;
  amount: number;
  type: 'CONSUMABLE';
  description: string;
  durationText: string;
  badge: '1Y' | '∞';
}

export interface DayNote {
  id: string;
  dateKey: string; // YYYY-MM-DD
  text: string;
  category?: 'birthday' | 'anniversary' | 'shopping' | 'event' | 'meeting' | 'general';
  notify?: boolean; // Annual 6:00 AM private device notification
  createdAt: string;
}
