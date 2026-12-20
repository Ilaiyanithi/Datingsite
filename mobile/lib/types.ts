export type RelationshipStatus =
  | 'Friendship'
  | 'Situationship'
  | 'Benching'
  | 'Living Together'
  | 'Casual'
  | 'Serious';

export type RelFilter = 'All' | RelationshipStatus;

export interface Profile {
  id: string;
  name: string;
  age: number;
  city: string;
  relationship_status: RelationshipStatus;
  bio: string | null;
  avatar_url: string | null;
}

export const RELATIONSHIP_STATUSES: RelationshipStatus[] = [
  'Friendship',
  'Situationship',
  'Benching',
  'Living Together',
  'Casual',
  'Serious',
];

export const FILTER_OPTIONS: RelFilter[] = ['All', ...RELATIONSHIP_STATUSES];

export const PRIMARY_PINK = '#EC4899';

export const STATUS_BADGE_COLORS: Record<
  RelationshipStatus,
  { bg: string; text: string; border: string }
> = {
  Friendship: { bg: '#DBEAFE', text: '#1D4ED8', border: '#BFDBFE' },
  Situationship: { bg: '#F3E8FF', text: '#7E22CE', border: '#E9D5FF' },
  Benching: { bg: '#FEF9C3', text: '#A16207', border: '#FEF08A' },
  'Living Together': { bg: '#DCFCE7', text: '#15803D', border: '#BBF7D0' },
  Casual: { bg: '#FFEDD5', text: '#C2410C', border: '#FED7AA' },
  Serious: { bg: '#FFE4E6', text: '#BE123C', border: '#FECDD3' },
};

export const AVATAR_FALLBACK_COLORS = [
  '#EC4899',
  '#F43F5E',
  '#E11D48',
  '#DB2777',
  '#D946EF',
];

export function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .slice(0, 2)
      .join('') || '?'
  );
}

export function getAvatarColor(name: string): string {
  return AVATAR_FALLBACK_COLORS[name.length % AVATAR_FALLBACK_COLORS.length];
}
