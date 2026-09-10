// User roles in the system
export type UserRole = 'student' | 'department' | 'admin';

// Authentication status
export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'error' | 'verify-email';

// College interface for multi-college support
export interface College {
  id: string;
  name: string;
  code: string; // Unique college code (hashed in storage)
  domain?: string; // Optional email domain verification (e.g., "@college.edu")
  isActive: boolean;
  createdAt: string;
  adminEmail?: string;
}

// User profile stored in the system
export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department?: string;
  emailVerified: boolean;
  createdAt: string;
  collegeId: string; // Links user to their college
  collegeName: string;
}

// Access Code Verification Result
export interface AccessCodeVerificationResult {
  valid: boolean;
  role?: UserRole;
  departmentId?: Department | string;
  departments?: (Department | string)[];
  collegeId?: string;
  collegeName?: string;
  isActive?: boolean;
  error?: string;
}

// Suggestion categories
export type Category = 'academic' | 'infrastructure' | 'canteen' | 'transport';

// Private complaint categories (urgent - ragging/abuse)
export type PrivateCategory = 'ragging' | 'abuse';

// Academic subcategory - overall (public) or department (private)
export type AcademicType = 'overall' | 'department';

// Suggestion status
export type Status = 'pending' | 'reviewed' | 'resolved';

// Available departments
export const DEPARTMENTS = [
  'COMPUTER SCIENCE',
  'COMMERCE',
  'BCOM IT',
  'BCOM CS&CA',
  'BCOM PA',
  'BCA',
  'BIOTECH',
  'PSYCHOLOGY',
  'CT',
  'AIDS',
  'AIML',
  'IT',
  'BBA',
  'CDF',
  'TAMIL',
  'ENGLISH',
  'MATHS',
  'MATHEMATICS',
  'PHYSICS',
  'CHEMISTRY',
  'ECONOMICS'
] as const;

export type Department = typeof DEPARTMENTS[number];

// User type for app-level user state
export interface User {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  department?: Department;
  collegeId: string;
  collegeName: string;
}

// Year options
export const YEARS = ['I', 'II', 'III'] as const;
export type Year = typeof YEARS[number];

// Main suggestion interface
export interface Suggestion {
  id: string;
  text: string;
  category: Category;
  academicType?: AcademicType;
  department?: Department;
  year?: Year;
  status: Status;
  date: string;
  createdAt?: string;
  upvotes: number;
  upvotedBy: string[];
  isAnonymous: boolean;
  submitterEmail: string;
  submitterName: string;
  collegeId: string; // College isolation - suggestions filtered by college
  response?: string;
  respondedBy?: string;
  respondedAt?: string;
}

// Private complaint interface (for ragging/abuse - goes directly to admin)
export interface PrivateComplaint {
  id: string;
  type: PrivateCategory;
  text: string;
  // Student details (required for private complaints)
  studentName: string;
  registerNumber: string;
  class: string;
  department: string;
  mobileNumber: string;
  email: string;
  collegeId: string; // College isolation
  // Status tracking
  status: Status;
  date: string;
  createdAt?: string;
  response?: string;
  respondedBy?: string;
  respondedAt?: string;
  // Terms acceptance
  termsAccepted: boolean;
  termsAcceptedAt: string;
}

// Grouped items structure for smart complaint/suggestion clustering
export interface ItemGroup<T> {
  id: string;
  title: string;
  category?: string;
  department?: string;
  items: T[];
  count: number;
  latestDate: string;
  hasPending: boolean;
  statusSummary: {
    pending: number;
    reviewed: number;
    resolved: number;
  };
}

