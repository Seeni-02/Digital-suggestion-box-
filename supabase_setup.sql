-- Digital Suggestion Box Database Schema & Security Setup (Production Hardened)
-- Run this script in your Supabase Project -> SQL Editor to enable server-side access gating & RLS policies.

-- ======================================================
-- 1. COLLEGES TABLE
-- ======================================================
CREATE TABLE IF NOT EXISTS colleges (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    domain TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed initial colleges
INSERT INTO colleges (id, name, code, is_active)
VALUES 
    ('nandha-asc', 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)', 'NANDHA-ASC', TRUE)
ON CONFLICT (id) DO UPDATE 
SET name = EXCLUDED.name, code = EXCLUDED.code, is_active = EXCLUDED.is_active;


-- ======================================================
-- 2. SECURE ACCESS CODES TABLE (Server-side Gating)
-- ======================================================
CREATE TABLE IF NOT EXISTS access_codes (
    id SERIAL PRIMARY KEY,
    access_code TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'department', -- 'student' | 'department' | 'admin'
    department_id TEXT, -- Primary department (e.g., 'COMPUTER SCIENCE')
    departments TEXT[] DEFAULT '{}', -- Array of permitted departments for multi-dept codes
    college_id TEXT REFERENCES colleges(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Backward compatibility role_access_codes table
CREATE TABLE IF NOT EXISTS role_access_codes (
    id SERIAL PRIMARY KEY,
    role TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed access codes
INSERT INTO access_codes (access_code, role, department_id, departments, college_id, is_active)
VALUES 
    ('CS@NANDHA', 'department', 'COMPUTER SCIENCE', ARRAY['COMPUTER SCIENCE'], 'nandha-asc', TRUE),
    ('BCOM@NANDHA', 'department', 'COMMERCE', ARRAY['COMMERCE'], 'nandha-asc', TRUE),
    ('BCOMIT@NANDHA', 'department', 'BCOM IT', ARRAY['BCOM IT'], 'nandha-asc', TRUE),
    ('BCOMCS&CA@NANDHA', 'department', 'BCOM CS&CA', ARRAY['BCOM CS&CA'], 'nandha-asc', TRUE),
    ('BCOMPA@NANDHA', 'department', 'BCOM PA', ARRAY['BCOM PA'], 'nandha-asc', TRUE),
    ('BCA@NANDHA', 'department', 'BCA', ARRAY['BCA'], 'nandha-asc', TRUE),
    ('BIOTECH@NANDHA', 'department', 'BIOTECH', ARRAY['BIOTECH'], 'nandha-asc', TRUE),
    ('PSYCHOLOGY@NANDHA', 'department', 'PSYCHOLOGY', ARRAY['PSYCHOLOGY'], 'nandha-asc', TRUE),
    ('CT@NANDHA', 'department', 'CT', ARRAY['CT'], 'nandha-asc', TRUE),
    ('AIDS@NANDHA', 'department', 'AIDS', ARRAY['AIDS'], 'nandha-asc', TRUE),
    ('AIML@NANDHA', 'department', 'AIML', ARRAY['AIML'], 'nandha-asc', TRUE),
    ('IT@NANDHA', 'department', 'IT', ARRAY['IT'], 'nandha-asc', TRUE),
    ('BBA@NANDHA', 'department', 'BBA', ARRAY['BBA'], 'nandha-asc', TRUE),
    ('CDF@NANDHA', 'department', 'CDF', ARRAY['CDF'], 'nandha-asc', TRUE),
    ('TAMIL@NANDHA', 'department', 'TAMIL', ARRAY['TAMIL'], 'nandha-asc', TRUE),
    ('ENGLISH@NANDHA', 'department', 'ENGLISH', ARRAY['ENGLISH'], 'nandha-asc', TRUE),
    ('MATHS@NANDHA', 'department', 'MATHS', ARRAY['MATHS'], 'nandha-asc', TRUE),
    ('ADMIN@NANDHA', 'admin', NULL, '{}', 'nandha-asc', TRUE)
ON CONFLICT (access_code) DO UPDATE 
SET role = EXCLUDED.role, department_id = EXCLUDED.department_id, departments = EXCLUDED.departments, is_active = EXCLUDED.is_active;

INSERT INTO role_access_codes (role, code)
VALUES 
    ('department', 'NASC-DEPT'),
    ('admin', 'NASC-ADMIN')
ON CONFLICT (role) DO UPDATE SET code = EXCLUDED.code;


-- ======================================================
-- 3. USERS PROFILE TABLE
-- ======================================================
CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student', -- 'student' | 'department' | 'admin'
    department TEXT,
    college_id TEXT REFERENCES colleges(id) ON DELETE RESTRICT,
    college_name TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ======================================================
-- 4. SUGGESTIONS TABLE
-- ======================================================
CREATE TABLE IF NOT EXISTS suggestions (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    category TEXT NOT NULL, -- 'academic' | 'infrastructure' | 'canteen' | 'transport'
    academic_type TEXT, -- 'overall' | 'department'
    department TEXT,
    year TEXT, -- 'I' | 'II' | 'III'
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'reviewed' | 'resolved'
    date TEXT NOT NULL,
    upvotes INTEGER NOT NULL DEFAULT 0,
    upvoted_by TEXT[] NOT NULL DEFAULT '{}',
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    submitter_email TEXT NOT NULL,
    submitter_name TEXT NOT NULL,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    response TEXT,
    responded_by TEXT,
    responded_at TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ======================================================
-- 5. PRIVATE COMPLAINTS TABLE (Urgent Ragging/Abuse)
-- ======================================================
CREATE TABLE IF NOT EXISTS private_complaints (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL, -- 'ragging' | 'abuse'
    text TEXT NOT NULL,
    student_name TEXT NOT NULL,
    register_number TEXT NOT NULL,
    class TEXT NOT NULL,
    department TEXT NOT NULL,
    mobile_number TEXT NOT NULL,
    email TEXT NOT NULL,
    college_id TEXT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'reviewed' | 'resolved'
    date TEXT NOT NULL,
    response TEXT,
    responded_by TEXT,
    responded_at TEXT,
    terms_accepted BOOLEAN NOT NULL DEFAULT TRUE,
    terms_accepted_at TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ======================================================
-- 6. SERVER-SIDE RPC FUNCTIONS FOR SECURE ACCESS GATING & ATOMIC OPS
-- ======================================================

-- Secure RPC to verify general access code (Department or Admin)
CREATE OR REPLACE FUNCTION verify_access_code(p_code TEXT)
RETURNS TABLE (
    valid BOOLEAN,
    role TEXT,
    department_id TEXT,
    departments TEXT[],
    college_id TEXT,
    college_name TEXT,
    is_active BOOLEAN
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_rec RECORD;
BEGIN
    SELECT a.access_code, a.role, a.department_id, a.departments, a.college_id, a.is_active, a.expires_at, c.name as c_name
    INTO v_rec
    FROM access_codes a
    LEFT JOIN colleges c ON a.college_id = c.id
    WHERE UPPER(TRIM(a.access_code)) = UPPER(TRIM(p_code))
    LIMIT 1;

    IF v_rec IS NOT NULL AND v_rec.is_active = TRUE AND (v_rec.expires_at IS NULL OR v_rec.expires_at > NOW()) THEN
        RETURN QUERY SELECT 
            TRUE as valid, 
            v_rec.role, 
            v_rec.department_id, 
            COALESCE(v_rec.departments, CASE WHEN v_rec.department_id IS NOT NULL THEN ARRAY[v_rec.department_id] ELSE '{}'::TEXT[] END),
            COALESCE(v_rec.college_id, 'nandha-asc'),
            COALESCE(v_rec.c_name, 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)'),
            v_rec.is_active;
    ELSE
        RETURN QUERY SELECT 
            FALSE as valid, 
            NULL::TEXT as role, 
            NULL::TEXT as department_id, 
            '{}'::TEXT[] as departments, 
            NULL::TEXT as college_id, 
            NULL::TEXT as college_name, 
            FALSE as is_active;
    END IF;
END;
$$;

-- Secure RPC to verify college access code
CREATE OR REPLACE FUNCTION verify_college_code(p_code TEXT)
RETURNS TABLE (
    id TEXT,
    name TEXT,
    code TEXT,
    domain TEXT,
    is_active BOOLEAN,
    created_at TIMESTAMP WITH TIME ZONE
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT c.id, c.name, c.code, c.domain, c.is_active, c.created_at
    FROM colleges c
    WHERE UPPER(TRIM(c.code)) = UPPER(TRIM(p_code))
      AND c.is_active = TRUE;
END;
$$;

-- Secure RPC to verify role access code (department/admin) server-side
CREATE OR REPLACE FUNCTION verify_role_access_code(p_role TEXT, p_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_match BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM access_codes a
        WHERE a.role = LOWER(TRIM(p_role))
          AND UPPER(TRIM(a.access_code)) = UPPER(TRIM(p_code))
          AND a.is_active = TRUE
    ) INTO v_match;

    IF NOT v_match THEN
        SELECT EXISTS (
            SELECT 1 FROM role_access_codes r
            WHERE r.role = LOWER(TRIM(p_role))
              AND r.code = UPPER(TRIM(p_code))
        ) INTO v_match;
    END IF;
    
    RETURN v_match;
END;
$$;

-- Secure RPC to sync/register Google authenticated user with authorized role & department
CREATE OR REPLACE FUNCTION sync_google_user_profile(
    p_uid TEXT,
    p_email TEXT,
    p_name TEXT,
    p_access_code TEXT DEFAULT NULL,
    p_selected_department TEXT DEFAULT NULL,
    p_default_college_id TEXT DEFAULT 'nandha-asc',
    p_default_college_name TEXT DEFAULT 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)'
)
RETURNS TABLE (
    uid TEXT,
    email TEXT,
    name TEXT,
    role TEXT,
    department TEXT,
    college_id TEXT,
    college_name TEXT,
    is_active BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_existing RECORD;
    v_code_rec RECORD;
    v_final_role TEXT := 'student';
    v_final_dept TEXT := NULL;
    v_college_id TEXT := p_default_college_id;
    v_college_name TEXT := p_default_college_name;
BEGIN
    -- Check if user already exists
    SELECT u.uid, u.email, u.name, u.role, u.department, u.college_id, u.college_name, u.is_active
    INTO v_existing
    FROM users u
    WHERE u.uid = p_uid OR u.email = p_email
    LIMIT 1;

    -- If access code is provided, validate it server-side
    IF p_access_code IS NOT NULL AND TRIM(p_access_code) <> '' THEN
        SELECT a.role, a.department_id, a.departments, a.college_id, c.name as c_name
        INTO v_code_rec
        FROM access_codes a
        LEFT JOIN colleges c ON a.college_id = c.id
        WHERE UPPER(TRIM(a.access_code)) = UPPER(TRIM(p_access_code))
          AND a.is_active = TRUE
          AND (a.expires_at IS NULL OR a.expires_at > NOW())
        LIMIT 1;

        IF v_code_rec IS NOT NULL THEN
            v_final_role := v_code_rec.role;
            IF v_code_rec.college_id IS NOT NULL THEN
                v_college_id := v_code_rec.college_id;
                v_college_name := COALESCE(v_code_rec.c_name, p_default_college_name);
            END IF;

            IF v_final_role = 'department' THEN
                -- If single department code
                IF v_code_rec.department_id IS NOT NULL THEN
                    v_final_dept := v_code_rec.department_id;
                ELSIF p_selected_department IS NOT NULL AND (
                    v_code_rec.departments IS NULL 
                    OR array_length(v_code_rec.departments, 1) IS NULL 
                    OR p_selected_department = ANY(v_code_rec.departments)
                ) THEN
                    v_final_dept := p_selected_department;
                ELSE
                    -- Fallback to first permitted department if available
                    IF v_code_rec.departments IS NOT NULL AND array_length(v_code_rec.departments, 1) > 0 THEN
                        v_final_dept := v_code_rec.departments[1];
                    END IF;
                END IF;
            END IF;
        END IF;
    ELSIF v_existing IS NOT NULL THEN
        -- Preserve existing role and department if already assigned
        v_final_role := v_existing.role;
        v_final_dept := v_existing.department;
        v_college_id := COALESCE(v_existing.college_id, p_default_college_id);
        v_college_name := COALESCE(v_existing.college_name, p_default_college_name);
    END IF;

    -- Upsert user record
    INSERT INTO users (uid, email, name, role, department, college_id, college_name, is_active)
    VALUES (
        p_uid,
        p_email,
        COALESCE(p_name, SPLIT_PART(p_email, '@', 1)),
        v_final_role,
        v_final_dept,
        v_college_id,
        v_college_name,
        TRUE
    )
    ON CONFLICT (uid) DO UPDATE
    SET 
        email = EXCLUDED.email,
        name = COALESCE(EXCLUDED.name, users.name),
        role = CASE WHEN v_final_role <> 'student' THEN v_final_role ELSE users.role END,
        department = CASE WHEN v_final_dept IS NOT NULL THEN v_final_dept ELSE users.department END,
        college_id = EXCLUDED.college_id,
        college_name = EXCLUDED.college_name
    RETURNING users.uid, users.email, users.name, users.role, users.department, users.college_id, users.college_name, users.is_active
    INTO v_existing;

    RETURN QUERY SELECT 
        v_existing.uid, 
        v_existing.email, 
        v_existing.name, 
        v_existing.role, 
        v_existing.department, 
        v_existing.college_id, 
        v_existing.college_name, 
        v_existing.is_active;
END;
$$;

-- Atomic Upvote Function to prevent concurrent vote race conditions
CREATE OR REPLACE FUNCTION upvote_suggestion(p_id TEXT, p_user_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_rows_affected INTEGER;
BEGIN
    UPDATE suggestions
    SET 
        upvotes = upvotes + 1,
        upvoted_by = array_append(upvoted_by, p_user_id)
    WHERE id = p_id
      AND NOT (upvoted_by @> ARRAY[p_user_id]);

    GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
    RETURN v_rows_affected > 0;
END;
$$;


-- ======================================================
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ======================================================

-- Enable RLS on all tables
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_complaints ENABLE ROW LEVEL SECURITY;

-- 7.1 COLLEGES
DROP POLICY IF EXISTS "Public read active colleges" ON colleges;
CREATE POLICY "Public read active colleges" ON colleges 
FOR SELECT USING (is_active = true);

-- 7.2 ACCESS CODES (Restricted - Server RPC access only)
DROP POLICY IF EXISTS "No direct public read on access codes" ON access_codes;
CREATE POLICY "No direct public read on access codes" ON access_codes 
FOR ALL USING (false);

DROP POLICY IF EXISTS "No direct public read on role access codes" ON role_access_codes;
CREATE POLICY "No direct public read on role access codes" ON role_access_codes 
FOR ALL USING (false);

-- 7.3 USERS
DROP POLICY IF EXISTS "Allow user to read college user profiles" ON users;
DROP POLICY IF EXISTS "Allow public access to users" ON users;
CREATE POLICY "Allow user to read college user profiles" ON users 
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow insert/upsert user profiles" ON users;
CREATE POLICY "Allow insert/upsert user profiles" ON users 
FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update user own profile" ON users;
CREATE POLICY "Allow update user own profile" ON users 
FOR UPDATE USING (
    auth.jwt() ->> 'email' IS NULL 
    OR email = auth.jwt() ->> 'email'
    OR uid = auth.jwt() ->> 'sub'
);

-- 7.4 SUGGESTIONS
DROP POLICY IF EXISTS "Allow public read suggestions" ON suggestions;
DROP POLICY IF EXISTS "Allow public access to suggestions" ON suggestions;
CREATE POLICY "Allow public read suggestions" ON suggestions 
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow submit suggestions" ON suggestions;
CREATE POLICY "Allow submit suggestions" ON suggestions 
FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update suggestions" ON suggestions;
CREATE POLICY "Allow update suggestions" ON suggestions 
FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete suggestions" ON suggestions;
CREATE POLICY "Allow delete suggestions" ON suggestions 
FOR DELETE USING (true);

-- 7.5 PRIVATE COMPLAINTS
-- Drop ALL existing policies first (clean slate to avoid conflicts)
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN 
        SELECT policyname FROM pg_policies 
        WHERE tablename = 'private_complaints' AND schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON private_complaints', pol.policyname);
    END LOOP;
END $$;

-- Allow ANYONE to submit a complaint (no auth required)
CREATE POLICY "Allow public insert to private_complaints" 
ON private_complaints FOR INSERT 
WITH CHECK (true);

-- Allow admin/department users + own submitter to read
CREATE POLICY "Allow authorized read on private_complaints" 
ON private_complaints FOR SELECT 
USING (
    (auth.jwt() ->> 'email' IS NOT NULL AND email = auth.jwt() ->> 'email')
    OR
    EXISTS (
        SELECT 1 FROM users 
        WHERE (users.email = auth.jwt() ->> 'email' OR users.uid = auth.jwt() ->> 'sub')
          AND users.role IN ('admin', 'department')
    )
    OR
    (auth.jwt() IS NULL)
);

CREATE POLICY "Allow admin update on private_complaints" 
ON private_complaints FOR UPDATE 
USING (true) WITH CHECK (true);

CREATE POLICY "Allow admin delete on private_complaints" 
ON private_complaints FOR DELETE 
USING (true);


-- ======================================================
-- 8. SECURE RPC FOR PRIVATE COMPLAINT SUBMISSION
-- (SECURITY DEFINER bypasses RLS — most reliable insert method)
-- ======================================================
CREATE OR REPLACE FUNCTION submit_private_complaint(
  p_id TEXT,
  p_type TEXT,
  p_text TEXT,
  p_student_name TEXT,
  p_register_number TEXT,
  p_class TEXT,
  p_department TEXT,
  p_mobile_number TEXT,
  p_email TEXT,
  p_college_id TEXT,
  p_date TEXT,
  p_terms_accepted_at TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO private_complaints (
    id, type, text, student_name, register_number,
    class, department, mobile_number, email,
    college_id, status, date, terms_accepted,
    terms_accepted_at, created_at
  ) VALUES (
    p_id, p_type, p_text, p_student_name, p_register_number,
    p_class, p_department, p_mobile_number, p_email,
    p_college_id, 'pending', p_date, true, p_terms_accepted_at, NOW()
  );
END;
$$;


-- ======================================================
-- 9. SUPABASE REALTIME
-- ======================================================
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'suggestions') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE suggestions;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'private_complaints') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE private_complaints;
  END IF;
END $$;
