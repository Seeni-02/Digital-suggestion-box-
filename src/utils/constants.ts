import { Category, Status } from '../types';

export const CATEGORY_ICONS: Record<Category, string> = {
  academic: '📚',
  infrastructure: '🏢',
  canteen: '🍽️',
  transport: '🚌',
};

export const CATEGORY_LABELS: Record<Category, string> = {
  academic: 'Academic',
  infrastructure: 'Infrastructure',
  canteen: 'Canteen & Food',
  transport: 'Transport',
};

export const STATUS_COLORS: Record<Status, string> = {
  pending: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  reviewed: 'bg-blue-100 text-blue-700 border-blue-300',
  resolved: 'bg-green-100 text-green-700 border-green-300',
};

export const STATUS_BADGE_COLORS: Record<Status, string> = {
  pending: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  reviewed: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  resolved: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
};
