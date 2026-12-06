// Fixed lists shared by models and validation (same values as the React app).
export const ROLES = ['traveller', 'partner', 'admin']
export const CATEGORIES = ['beaches', 'mountains', 'heritage', 'wellness', 'adventure', 'romance']
export const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America']

export const PACKAGE_STATUSES = ['draft', 'pending_review', 'published', 'rejected', 'archived']
export const TRIP_STATUSES = ['planning', 'booked', 'completed', 'cancelled']
export const ITEM_TYPES = ['activity', 'food', 'stay', 'transport', 'sightseeing', 'other']
export const EXPENSE_CATEGORIES = ['stay', 'transport', 'food', 'activities', 'shopping', 'other']

export const BOOKING_STATUSES = ['pending_payment', 'requested', 'confirmed', 'cancellation_requested', 'completed', 'cancelled', 'rejected']
// Bookings that still "count" for a traveller (used for duplicate checks).
export const ACTIVE_BOOKING_STATUSES = ['pending_payment', 'requested', 'confirmed', 'cancellation_requested']
// Bookings that hold seats on a departure.
export const SEAT_HOLDING_STATUSES = ['requested', 'confirmed', 'cancellation_requested']
// Bookings that count as (mock) revenue.
export const EARNING_STATUSES = ['requested', 'confirmed', 'completed', 'cancellation_requested']

// Status changes an admin may make (the booking status machine).
export const ADMIN_TRANSITIONS = {
  pending_payment: ['cancelled'],
  requested: ['confirmed', 'rejected'],
  confirmed: ['completed', 'cancelled'],
  cancellation_requested: ['cancelled', 'confirmed'],
  rejected: [],
  cancelled: [],
  completed: [],
}

export const NOTIFICATION_TYPES = [
  'booking_requested',
  'booking_confirmed',
  'booking_rejected',
  'cancellation_requested',
  'booking_cancelled',
  'review_received',
  'package_approved',
  'package_rejected',
  'system',
]
