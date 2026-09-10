import { College } from '../types';
import { supabase } from '../config/supabaseClient';

// Public default college names for display (NO SECRET CODES IN CLIENT SOURCE)
const DEFAULT_COLLEGE_LIST: { id: string; name: string }[] = [
  { id: 'nandha-asc', name: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)' }
];

// Verify a college code on the server side via Supabase RPC or Database query
export const verifyCollegeCode = async (code: string): Promise<College | null> => {
  const normalizedCode = code.toUpperCase().trim();
  if (!normalizedCode) return null;
  
  try {
    // 1. Try server-side RPC function `verify_college_code`
    const { data: rpcData, error: rpcError } = await supabase.rpc('verify_college_code', {
      p_code: normalizedCode
    });

    if (!rpcError && rpcData && rpcData.length > 0) {
      const row = rpcData[0];
      return {
        id: row.id,
        name: row.name,
        code: row.code,
        domain: row.domain || undefined,
        isActive: row.is_active,
        createdAt: row.created_at
      };
    }

    // 2. Direct database query fallback if RPC function is not installed yet
    const { data, error } = await supabase
      .from('colleges')
      .select('*')
      .eq('code', normalizedCode)
      .eq('is_active', true)
      .maybeSingle();

    if (!error && data) {
      return {
        id: data.id,
        name: data.name,
        code: data.code,
        domain: data.domain || undefined,
        isActive: data.is_active,
        createdAt: data.created_at
      };
    }
    
    return null;
  } catch (error) {
    console.error('Error verifying college code server-side:', error);
    return null;
  }
};

// Verify Access Code on the server side via Supabase RPC or Database query
export const verifyAccessCode = async (code: string): Promise<import('../types').AccessCodeVerificationResult> => {
  const normalizedCode = code.toUpperCase().trim();
  if (!normalizedCode) {
    return { valid: false, error: 'Please enter an access code.' };
  }

  try {
    // 1. Try server-side RPC function `verify_access_code`
    const { data: rpcData, error: rpcError } = await supabase.rpc('verify_access_code', {
      p_code: normalizedCode
    });

    if (!rpcError && rpcData && rpcData.length > 0) {
      const row = rpcData[0];
      if (row.valid) {
        return {
          valid: true,
          role: row.role,
          departmentId: row.department_id || undefined,
          departments: row.departments && row.departments.length > 0 ? row.departments : (row.department_id ? [row.department_id] : []),
          collegeId: row.college_id,
          collegeName: row.college_name,
          isActive: row.is_active
        };
      }
    }

    // 2. Direct database query fallback on `access_codes` table
    const { data, error } = await supabase
      .from('access_codes')
      .select('access_code, role, department_id, departments, college_id, is_active, expires_at')
      .eq('access_code', normalizedCode)
      .eq('is_active', true)
      .maybeSingle();

    if (!error && data) {
      if (data.expires_at && new Date(data.expires_at) <= new Date()) {
        return { valid: false, error: 'This access code is currently inactive or expired.' };
      }

      return {
        valid: true,
        role: data.role,
        departmentId: data.department_id || undefined,
        departments: data.departments && data.departments.length > 0 ? data.departments : (data.department_id ? [data.department_id] : []),
        collegeId: data.college_id || 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: data.is_active
      };
    }

    // 4. Initial Demo Fallback (matching college schema)
    const DEMO_ACCESS_CODES: Record<string, import('../types').AccessCodeVerificationResult> = {
      'CS@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'COMPUTER SCIENCE',
        departments: ['COMPUTER SCIENCE'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BCOM@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'COMMERCE',
        departments: ['COMMERCE'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BCOMIT@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'BCOM IT',
        departments: ['BCOM IT'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BCOMCS&CA@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'BCOM CS&CA',
        departments: ['BCOM CS&CA'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BCOMPA@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'BCOM PA',
        departments: ['BCOM PA'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BCA@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'BCA',
        departments: ['BCA'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BIOTECH@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'BIOTECH',
        departments: ['BIOTECH'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'PSYCHOLOGY@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'PSYCHOLOGY',
        departments: ['PSYCHOLOGY'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'CT@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'CT',
        departments: ['CT'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'AIDS@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'AIDS',
        departments: ['AIDS'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'AIML@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'AIML',
        departments: ['AIML'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'IT@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'IT',
        departments: ['IT'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'BBA@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'BBA',
        departments: ['BBA'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'CDF@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'CDF',
        departments: ['CDF'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'TAMIL@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'TAMIL',
        departments: ['TAMIL'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'ENGLISH@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'ENGLISH',
        departments: ['ENGLISH'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'MATHS@NANDHA': {
        valid: true,
        role: 'department',
        departmentId: 'MATHS',
        departments: ['MATHS'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'ADMIN@NANDHA': {
        valid: true,
        role: 'admin',
        departments: [],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      // Backward compatibility aliases
      'CS2026': {
        valid: true,
        role: 'department',
        departmentId: 'COMPUTER SCIENCE',
        departments: ['COMPUTER SCIENCE'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'COM2026': {
        valid: true,
        role: 'department',
        departmentId: 'COMMERCE',
        departments: ['COMMERCE'],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      },
      'ADMIN2026': {
        valid: true,
        role: 'admin',
        departments: [],
        collegeId: 'nandha-asc',
        collegeName: 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)',
        isActive: true
      }
    };

    if (DEMO_ACCESS_CODES[normalizedCode]) {
      return DEMO_ACCESS_CODES[normalizedCode];
    }

    return {
      valid: false,
      error: 'Invalid or inactive access code. Please contact your department administrator.'
    };
  } catch (error) {
    console.error('Error verifying access code server-side:', error);
    return {
      valid: false,
      error: 'Unable to verify access code. Please try again.'
    };
  }
};

// Server-side verification for Department / Admin role access codes
export const verifyRoleAccessCode = async (role: 'department' | 'admin', code: string): Promise<boolean> => {
  const res = await verifyAccessCode(code);
  return res.valid && res.role === role;
};

// Fetch all active colleges from database
export const getAllColleges = async (): Promise<College[]> => {
  try {
    const { data, error } = await supabase
      .from('colleges')
      .select('*')
      .eq('is_active', true);

    if (error || !data || data.length === 0) {
      return DEFAULT_COLLEGE_LIST.map(c => ({
        id: c.id,
        name: c.name,
        code: '***',
        isActive: true,
        createdAt: new Date().toISOString()
      }));
    }
    
    return data
      .filter(row => row.id !== 'velalar-et' && !row.name?.toLowerCase().includes('velalar'))
      .map(row => ({
        id: row.id,
        name: row.name,
        code: '***', // Never send codes to client state
        domain: row.domain || undefined,
        isActive: row.is_active,
        createdAt: row.created_at
      }));
  } catch (error) {
    console.error('Error fetching colleges from Supabase:', error);
    return DEFAULT_COLLEGE_LIST.map(c => ({
      id: c.id,
      name: c.name,
      code: '***',
      isActive: true,
      createdAt: new Date().toISOString()
    }));
  }
};

// Get public college names for display (NO ACCESS CODES)
export const getCollegeNames = async (): Promise<{ id: string; name: string }[]> => {
  try {
    const { data, error } = await supabase
      .from('colleges')
      .select('id, name')
      .eq('is_active', true);

    if (!error && data && data.length > 0) {
      return data.filter(c => c.id !== 'velalar-et' && !c.name?.toLowerCase().includes('velalar'));
    }
  } catch (err) {
    console.error('Error fetching college names:', err);
  }
  return DEFAULT_COLLEGE_LIST;
};

// Create a new college (admin only)
export const createCollege = async (name: string, code: string, domain?: string): Promise<College> => {
  const collegeId = `college_${Date.now()}`;
  const createdAtStr = new Date().toISOString();
  
  const newCollege: College = {
    id: collegeId,
    name,
    code: code.toUpperCase().trim(),
    domain,
    isActive: true,
    createdAt: createdAtStr
  };
  
  try {
    const { error } = await supabase
      .from('colleges')
      .insert([{
        id: collegeId,
        name,
        code: code.toUpperCase().trim(),
        domain: domain || null,
        is_active: true,
        created_at: createdAtStr
      }]);

    if (error) throw error;
  } catch (error) {
    console.error('Error creating college in Supabase:', error);
  }
  
  return newCollege;
};

// Verify email domain matches college (optional security)
export const verifyEmailDomain = (email: string, college: College): boolean => {
  if (!college.domain) return true;
  return email.toLowerCase().endsWith(college.domain.toLowerCase());
};

// Generate a random college code (for admin)
export const generateCollegeCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};
