// Supabase Database Storage Utilities
// Stores suggestions, private complaints, and user data in Supabase SQL Database
// LocalStorage is still used only to cache the current user's session locally for fast page loads

import { Suggestion, User, UserRole, PrivateComplaint, AcademicType, Department, Year, Category, Status } from '../types';
import { supabase } from '../config/supabaseClient';

const CURRENT_USER_KEY = 'dsb_current_user';

// ============ DB ROW SCHEMAS ============

export interface DbSuggestionRow {
  id: string;
  text: string;
  category: Category;
  academic_type?: AcademicType | null;
  department?: Department | null;
  year?: Year | null;
  status: Status;
  date: string;
  created_at?: string;
  created_at_iso?: string;
  upvotes: number;
  upvoted_by: string[];
  is_anonymous: boolean;
  submitter_email: string;
  submitter_name: string;
  college_id: string;
  response?: string | null;
  responded_by?: string | null;
  responded_at?: string | null;
}

export interface DbPrivateComplaintRow {
  id: string;
  type: 'ragging' | 'abuse';
  text: string;
  student_name: string;
  register_number: string;
  class: string;
  department: string;
  mobile_number: string;
  email: string;
  college_id: string;
  status: Status;
  date: string;
  created_at?: string;
  created_at_iso?: string;
  response?: string | null;
  responded_by?: string | null;
  responded_at?: string | null;
  terms_accepted: boolean;
  terms_accepted_at: string;
}

export interface DbUserRow {
  uid: string;
  email: string;
  name: string;
  role: 'student' | 'department' | 'admin';
  department?: string | null;
  college_id: string;
  college_name: string;
  created_at?: string;
}

// ============ MAPPING UTILITIES ============

const mapDbSuggestion = (dbSug: DbSuggestionRow): Suggestion => ({
  id: dbSug.id,
  text: dbSug.text,
  category: dbSug.category,
  academicType: dbSug.academic_type || undefined,
  department: dbSug.department || undefined,
  year: dbSug.year || undefined,
  status: dbSug.status,
  date: dbSug.date,
  createdAt: dbSug.created_at || dbSug.created_at_iso || undefined,
  upvotes: dbSug.upvotes || 0,
  upvotedBy: dbSug.upvoted_by || [],
  isAnonymous: dbSug.is_anonymous,
  submitterEmail: dbSug.submitter_email,
  submitterName: dbSug.submitter_name,
  collegeId: dbSug.college_id,
  response: dbSug.response || undefined,
  respondedBy: dbSug.responded_by || undefined,
  respondedAt: dbSug.responded_at || undefined,
});

const mapDbPrivateComplaint = (dbComp: DbPrivateComplaintRow): PrivateComplaint => ({
  id: dbComp.id,
  type: dbComp.type,
  text: dbComp.text,
  studentName: dbComp.student_name,
  registerNumber: dbComp.register_number,
  class: dbComp.class,
  department: dbComp.department,
  mobileNumber: dbComp.mobile_number,
  email: dbComp.email,
  collegeId: dbComp.college_id,
  status: dbComp.status,
  date: dbComp.date,
  createdAt: dbComp.created_at || dbComp.created_at_iso || undefined,
  response: dbComp.response || undefined,
  respondedBy: dbComp.responded_by || undefined,
  respondedAt: dbComp.responded_at || undefined,
  termsAccepted: dbComp.terms_accepted,
  termsAcceptedAt: dbComp.terms_accepted_at,
});

const mapDbUser = (dbUser: DbUserRow): User => ({
  uid: dbUser.uid,
  email: dbUser.email,
  name: dbUser.name,
  role: dbUser.role,
  department: (dbUser.department as Department) || undefined,
  collegeId: dbUser.college_id,
  collegeName: dbUser.college_name,
});

// ============ SUGGESTIONS ============

// Get suggestions filtered by college ID
export const getSuggestions = async (collegeId?: string): Promise<Suggestion[]> => {
  try {
    let query = supabase.from('suggestions').select('*');
    if (collegeId) {
      query = query.eq('college_id', collegeId);
    }
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching suggestions from Supabase:', error);
      return [];
    }
    return (data || []).map((item) => mapDbSuggestion(item as DbSuggestionRow));
  } catch (error) {
    console.error('Exception in getSuggestions:', error);
    return [];
  }
};

// Get public suggestions only (academicType !== 'department')
export const getPublicSuggestions = async (collegeId: string): Promise<Suggestion[]> => {
  try {
    const { data, error } = await supabase
      .from('suggestions')
      .select('*')
      .eq('college_id', collegeId)
      .or('academic_type.neq.department,academic_type.is.null')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching public suggestions from Supabase:', error);
      return [];
    }
    return (data || []).map((item) => mapDbSuggestion(item as DbSuggestionRow));
  } catch (error) {
    console.error('Exception in getPublicSuggestions:', error);
    return [];
  }
};

// Get department-specific suggestions
export const getDepartmentSuggestions = async (collegeId: string, department: string): Promise<Suggestion[]> => {
  try {
    const { data, error } = await supabase
      .from('suggestions')
      .select('*')
      .eq('college_id', collegeId)
      .eq('academic_type', 'department')
      .eq('department', department)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching department suggestions from Supabase:', error);
      return [];
    }
    return (data || []).map((item) => mapDbSuggestion(item as DbSuggestionRow));
  } catch (error) {
    console.error('Exception in getDepartmentSuggestions:', error);
    return [];
  }
};

// Rate Limit Checker: 1 suggestion per 24 hours per user
export const checkSuggestionRateLimit = (userEmail: string): { allowed: boolean; remainingHours?: number; remainingMs?: number } => {
  if (!userEmail) return { allowed: true };
  const lastTimestampStr = localStorage.getItem(`dsb_rate_limit_suggestion_${userEmail}`);
  if (!lastTimestampStr) return { allowed: true };

  const lastTimestamp = parseInt(lastTimestampStr, 10);
  const now = Date.now();
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  const elapsed = now - lastTimestamp;

  if (elapsed < TWENTY_FOUR_HOURS) {
    const remainingMs = TWENTY_FOUR_HOURS - elapsed;
    const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));
    return { allowed: false, remainingHours, remainingMs };
  }
  return { allowed: true };
};

// Rate Limit Checker: 1 private complaint per 24 hours per user
export const checkPrivateComplaintRateLimit = (userEmail: string): { allowed: boolean; remainingHours?: number; remainingMs?: number } => {
  if (!userEmail) return { allowed: true };
  const lastTimestampStr = localStorage.getItem(`dsb_rate_limit_private_${userEmail}`);
  if (!lastTimestampStr) return { allowed: true };

  const lastTimestamp = parseInt(lastTimestampStr, 10);
  const now = Date.now();
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  const elapsed = now - lastTimestamp;

  if (elapsed < TWENTY_FOUR_HOURS) {
    const remainingMs = TWENTY_FOUR_HOURS - elapsed;
    const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));
    return { allowed: false, remainingHours, remainingMs };
  }
  return { allowed: true };
};

// Add new suggestion
export const addSuggestion = async (
  suggestion: Omit<Suggestion, 'id' | 'date' | 'upvotes' | 'upvotedBy' | 'status'>
): Promise<Suggestion> => {
  const newId = `sug_${Date.now()}`;
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB');
  const nowIso = now.toISOString();

  const dbData: Partial<DbSuggestionRow> = {
    id: newId,
    text: suggestion.text,
    category: suggestion.category,
    academic_type: suggestion.academicType || null,
    department: suggestion.department || null,
    year: suggestion.year || null,
    status: 'pending',
    date: dateStr,
    upvotes: 0,
    upvoted_by: [],
    is_anonymous: suggestion.isAnonymous,
    submitter_email: suggestion.submitterEmail,
    submitter_name: suggestion.submitterName,
    college_id: suggestion.collegeId,
    created_at: nowIso,
  };

  // Record submission timestamp for 24h rate limiting
  if (suggestion.submitterEmail) {
    localStorage.setItem(`dsb_rate_limit_suggestion_${suggestion.submitterEmail}`, Date.now().toString());
  }

  try {
    const { data, error } = await supabase
      .from('suggestions')
      .insert([dbData])
      .select()
      .single();

    if (error) {
      console.error('Error adding suggestion to Supabase:', error);
      throw new Error(`Supabase Error (${error.code || 'RLS'}): ${error.message}`);
    }
    return mapDbSuggestion(data as DbSuggestionRow);
  } catch (error) {
    console.error('Exception in addSuggestion:', error);
    throw error;
  }
};

// Update suggestion
export const updateSuggestion = async (id: string, updates: Partial<Suggestion>): Promise<void> => {
  try {
    const dbUpdates: Partial<DbSuggestionRow> = {};
    if (updates.text !== undefined) dbUpdates.text = updates.text;
    if (updates.category !== undefined) dbUpdates.category = updates.category;
    if (updates.academicType !== undefined) dbUpdates.academic_type = updates.academicType || null;
    if (updates.department !== undefined) dbUpdates.department = updates.department || null;
    if (updates.year !== undefined) dbUpdates.year = updates.year || null;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.upvotes !== undefined) dbUpdates.upvotes = updates.upvotes;
    if (updates.upvotedBy !== undefined) dbUpdates.upvoted_by = updates.upvotedBy;
    if (updates.response !== undefined) dbUpdates.response = updates.response || null;
    if (updates.respondedBy !== undefined) dbUpdates.responded_by = updates.respondedBy || null;
    if (updates.respondedAt !== undefined) dbUpdates.responded_at = updates.respondedAt || null;

    const { error } = await supabase
      .from('suggestions')
      .update(dbUpdates)
      .eq('id', id);

    if (error) {
      console.error('Error updating suggestion in Supabase:', error);
    }
  } catch (error) {
    console.error('Exception in updateSuggestion:', error);
  }
};

// Delete suggestion
export const deleteSuggestion = async (id: string): Promise<void> => {
  try {
    const { error } = await supabase
      .from('suggestions')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting suggestion from Supabase:', error);
    }
  } catch (error) {
    console.error('Exception in deleteSuggestion:', error);
  }
};

// Upvote suggestion (Atomic RPC with optimistic fallback)
export const upvoteSuggestion = async (id: string, userId: string): Promise<boolean> => {
  try {
    // 1. Try atomic PostgreSQL RPC function if available
    const { data: rpcSuccess, error: rpcError } = await supabase.rpc('upvote_suggestion', {
      p_id: id,
      p_user_id: userId
    });

    if (!rpcError && typeof rpcSuccess === 'boolean') {
      return rpcSuccess;
    }

    // 2. Client fallback
    const { data: dbSug, error: fetchError } = await supabase
      .from('suggestions')
      .select('upvotes, upvoted_by')
      .eq('id', id)
      .single();

    if (fetchError || !dbSug) {
      console.error('Error fetching suggestion for upvote:', fetchError);
      return false;
    }

    const upvotedBy: string[] = dbSug.upvoted_by || [];
    if (!upvotedBy.includes(userId)) {
      const updatedUpvotedBy = [...upvotedBy, userId];
      const updatedUpvotes = (dbSug.upvotes || 0) + 1;

      const { error: updateError } = await supabase
        .from('suggestions')
        .update({
          upvotes: updatedUpvotes,
          upvoted_by: updatedUpvotedBy
        })
        .eq('id', id);

      if (updateError) {
        console.error('Error saving upvote to Supabase:', updateError);
        return false;
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Exception in upvoteSuggestion:', error);
    return false;
  }
};

// ============ PRIVATE COMPLAINTS ============

// Get private complaints filtered by college ID
export const getPrivateComplaints = async (collegeId?: string): Promise<PrivateComplaint[]> => {
  try {
    let query = supabase.from('private_complaints').select('*');
    if (collegeId) {
      query = query.eq('college_id', collegeId);
    }
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching private complaints from Supabase:', error);
      return [];
    }
    return (data || []).map((item) => mapDbPrivateComplaint(item as DbPrivateComplaintRow));
  } catch (error) {
    console.error('Exception in getPrivateComplaints:', error);
    return [];
  }
};

// Add private complaint — uses SECURITY DEFINER RPC to bypass RLS
export const addPrivateComplaint = async (
  complaint: Omit<PrivateComplaint, 'id' | 'date' | 'status' | 'termsAcceptedAt'>
): Promise<PrivateComplaint> => {
  const newId = `comp_${Date.now()}`;
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB');
  const nowIso = now.toISOString();

  // Record private complaint timestamp for 24h rate limiting
  if (complaint.email) {
    localStorage.setItem(`dsb_rate_limit_private_${complaint.email}`, Date.now().toString());
  }

  try {
    // Use RPC (SECURITY DEFINER) to bypass RLS on private_complaints table
    const { error } = await supabase.rpc('submit_private_complaint', {
      p_id: newId,
      p_type: complaint.type,
      p_text: complaint.text,
      p_student_name: complaint.studentName,
      p_register_number: complaint.registerNumber,
      p_class: complaint.class,
      p_department: complaint.department,
      p_mobile_number: complaint.mobileNumber,
      p_email: complaint.email,
      p_college_id: complaint.collegeId,
      p_date: dateStr,
      p_terms_accepted_at: nowIso,
    });

    if (error) {
      console.error('Error adding private complaint via RPC:', error);
      throw new Error(`Supabase Error (${error.code || 'RPC'}): ${error.message}`);
    }

    // Return a locally constructed complaint object (RPC returns void)
    return {
      id: newId,
      type: complaint.type,
      text: complaint.text,
      studentName: complaint.studentName,
      registerNumber: complaint.registerNumber,
      class: complaint.class,
      department: complaint.department,
      mobileNumber: complaint.mobileNumber,
      email: complaint.email,
      collegeId: complaint.collegeId,
      status: 'pending',
      date: dateStr,
      termsAccepted: true,
      termsAcceptedAt: nowIso,
    };
  } catch (error) {
    console.error('Exception in addPrivateComplaint:', error);
    throw error;
  }
};

// Update private complaint
export const updatePrivateComplaint = async (id: string, updates: Partial<PrivateComplaint>): Promise<void> => {
  try {
    const dbUpdates: Partial<DbPrivateComplaintRow> = {};
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.response !== undefined) dbUpdates.response = updates.response || null;
    if (updates.respondedBy !== undefined) dbUpdates.responded_by = updates.respondedBy || null;
    if (updates.respondedAt !== undefined) dbUpdates.responded_at = updates.respondedAt || null;

    const { error } = await supabase
      .from('private_complaints')
      .update(dbUpdates)
      .eq('id', id);

    if (error) {
      console.error('Error updating private complaint in Supabase:', error);
    }
  } catch (error) {
    console.error('Exception in updatePrivateComplaint:', error);
  }
};

// Delete private complaint
export const deletePrivateComplaint = async (id: string): Promise<void> => {
  try {
    const { error } = await supabase
      .from('private_complaints')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting private complaint from Supabase:', error);
    }
  } catch (error) {
    console.error('Exception in deletePrivateComplaint:', error);
  }
};

// ============ USER PROFILE MANAGEMENT ============

export const getUsers = async (): Promise<User[]> => {
  try {
    const { data, error } = await supabase.from('users').select('*');
    if (error) {
      console.error('Error getting users from Supabase:', error);
      return [];
    }
    return (data || []).map((item) => mapDbUser(item as DbUserRow));
  } catch (error) {
    console.error('Exception in getUsers:', error);
    return [];
  }
};

export const saveUser = async (user: User): Promise<void> => {
  try {
    const dbUser: Partial<DbUserRow> = {
      uid: user.uid,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department || null,
      college_id: user.collegeId,
      college_name: user.collegeName,
    };

    const { error } = await supabase
      .from('users')
      .upsert([dbUser]);

    if (error) {
      console.error('Error saving user profile to Supabase:', error);
    }
  } catch (error) {
    console.error('Exception in saveUser:', error);
  }
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (error) {
      console.error('Error getting user by email from Supabase:', error);
      return null;
    }
    return data ? mapDbUser(data as DbUserRow) : null;
  } catch (error) {
    console.error('Exception in getUserByEmail:', error);
    return null;
  }
};

export const getUserByUid = async (uid: string): Promise<User | null> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('uid', uid)
      .maybeSingle();

    if (error) {
      console.error('Error getting user by UID from Supabase:', error);
      return null;
    }
    return data ? mapDbUser(data as DbUserRow) : null;
  } catch (error) {
    console.error('Exception in getUserByUid:', error);
    return null;
  }
};

// Sync Google OAuth User with Server-Side Verified Role & Department
export const syncGoogleUserProfile = async (
  uid: string,
  email: string,
  name: string,
  accessCode?: string | null,
  selectedDepartment?: string | null,
  collegeId: string = 'nandha-asc',
  collegeName: string = 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)'
): Promise<User> => {
  const domain = email.split('@')[1]?.toLowerCase();
  if (domain !== 'nandhaarts.org') {
    throw new Error('Access denied. Please use your official @nandhaarts.org account.');
  }

  try {
    // 1. Try server RPC function `sync_google_user_profile`
    const { data: rpcData, error: rpcError } = await supabase.rpc('sync_google_user_profile', {
      p_uid: uid,
      p_email: email,
      p_name: name || email.split('@')[0],
      p_access_code: accessCode ? accessCode.toUpperCase().trim() : null,
      p_selected_department: selectedDepartment || null,
      p_default_college_id: collegeId,
      p_default_college_name: collegeName
    });

    if (!rpcError && rpcData && rpcData.length > 0) {
      const row = rpcData[0];
      const user: User = {
        uid: row.uid,
        email: row.email,
        name: row.name,
        role: row.role as UserRole,
        department: (row.department as Department) || undefined,
        collegeId: row.college_id || collegeId,
        collegeName: row.college_name || collegeName
      };
      setCurrentUser(user);
      return user;
    }

    // 2. Direct database fallback if RPC not installed
    let finalRole: UserRole = 'student';
    let finalDept: Department | undefined = undefined;

    // Check if code was provided
    if (accessCode) {
      const normalizedCode = accessCode.toUpperCase().trim();
      const { data: codeData } = await supabase
        .from('access_codes')
        .select('*')
        .eq('access_code', normalizedCode)
        .eq('is_active', true)
        .maybeSingle();

      if (codeData) {
        finalRole = codeData.role as UserRole;
        if (finalRole === 'department') {
          if (codeData.department_id) {
            finalDept = codeData.department_id as Department;
          } else if (selectedDepartment && (!codeData.departments || codeData.departments.includes(selectedDepartment))) {
            finalDept = selectedDepartment as Department;
          } else if (codeData.departments && codeData.departments.length > 0) {
            finalDept = codeData.departments[0] as Department;
          }
        }
      } else {
        // Fallback for default demo access codes
        const CODE_MAP: Record<string, { role: UserRole; dept?: Department }> = {
          'CS@NANDHA': { role: 'department', dept: 'COMPUTER SCIENCE' },
          'BCOM@NANDHA': { role: 'department', dept: 'COMMERCE' },
          'BCOMIT@NANDHA': { role: 'department', dept: 'BCOM IT' },
          'BCOMCS&CA@NANDHA': { role: 'department', dept: 'BCOM CS&CA' },
          'BCOMPA@NANDHA': { role: 'department', dept: 'BCOM PA' },
          'BCA@NANDHA': { role: 'department', dept: 'BCA' },
          'BIOTECH@NANDHA': { role: 'department', dept: 'BIOTECH' },
          'PSYCHOLOGY@NANDHA': { role: 'department', dept: 'PSYCHOLOGY' },
          'CT@NANDHA': { role: 'department', dept: 'CT' },
          'AIDS@NANDHA': { role: 'department', dept: 'AIDS' },
          'AIML@NANDHA': { role: 'department', dept: 'AIML' },
          'IT@NANDHA': { role: 'department', dept: 'IT' },
          'BBA@NANDHA': { role: 'department', dept: 'BBA' },
          'CDF@NANDHA': { role: 'department', dept: 'CDF' },
          'TAMIL@NANDHA': { role: 'department', dept: 'TAMIL' },
          'ENGLISH@NANDHA': { role: 'department', dept: 'ENGLISH' },
          'MATHS@NANDHA': { role: 'department', dept: 'MATHS' },
          'ADMIN@NANDHA': { role: 'admin' },
          'CS2026': { role: 'department', dept: 'COMPUTER SCIENCE' },
          'COM2026': { role: 'department', dept: 'COMMERCE' },
          'ADMIN2026': { role: 'admin' }
        };

        if (CODE_MAP[normalizedCode]) {
          finalRole = CODE_MAP[normalizedCode].role;
          finalDept = CODE_MAP[normalizedCode].dept;
        }
      }
    } else {
      // Check if user already has an existing role/dept
      const existingUser = await getUserByUid(uid) || await getUserByEmail(email);
      if (existingUser) {
        finalRole = existingUser.role;
        finalDept = existingUser.department;
      }
    }

    const user: User = {
      uid,
      email,
      name: name || email.split('@')[0],
      role: finalRole,
      department: finalDept,
      collegeId,
      collegeName
    };

    await saveUser(user);
    setCurrentUser(user);
    return user;
  } catch (error) {
    console.error('Exception in syncGoogleUserProfile:', error);
    const fallbackUser: User = {
      uid,
      email,
      name: name || email.split('@')[0],
      role: 'student',
      collegeId,
      collegeName
    };
    setCurrentUser(fallbackUser);
    return fallbackUser;
  }
};

// ============ LOCAL CACHED CURRENT USER SESSION ============

export const getCurrentUser = (): User | null => {
  const data = localStorage.getItem(CURRENT_USER_KEY);
  return data ? JSON.parse(data) : null;
};

export const setCurrentUser = (user: User): void => {
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
};

export const clearCurrentUser = (): void => {
  localStorage.removeItem(CURRENT_USER_KEY);
};
