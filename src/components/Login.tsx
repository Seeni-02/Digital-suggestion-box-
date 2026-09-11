import React, { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../config/firebase';
import { supabase } from '../config/supabaseClient';
import { verifyAccessCode } from '../services/collegeService';
import { User, Department, AccessCodeVerificationResult } from '../types';
import { syncGoogleUserProfile } from '../utils/storage';

interface LoginProps {
  onLogin: (user: User) => void;
  initialPortal?: 'department' | 'admin' | 'student';
  prefilledCollegeId?: string;
  prefilledCollegeName?: string;
}

type PortalType = 'department' | 'admin' | 'student';
type DeptFlowStep = 'code' | 'select_dept' | 'welcome';
type AdminFlowStep = 'code' | 'welcome';

export const PENDING_AUTH_KEY = 'dsb_pending_oauth_auth';

export interface PendingOAuthState {
  accessCode?: string;
  role: 'student' | 'department' | 'admin';
  selectedDepartment?: string;
  collegeId: string;
  collegeName: string;
}

const Login: React.FC<LoginProps> = ({ onLogin, initialPortal = 'department', prefilledCollegeId, prefilledCollegeName }) => {
  // Current active portal
  const [portal, setPortal] = useState<PortalType>(initialPortal);

  // Department flow step
  const [deptStep, setDeptStep] = useState<DeptFlowStep>('code');
  const [deptCode, setDeptCode] = useState('');
  const [deptVerification, setDeptVerification] = useState<AccessCodeVerificationResult | null>(null);
  const [selectedDept, setSelectedDept] = useState<Department | string>('');

  // Admin flow step
  const [adminStep, setAdminStep] = useState<AdminFlowStep>('code');
  const [adminCode, setAdminCode] = useState('');
  const [adminVerification, setAdminVerification] = useState<AccessCodeVerificationResult | null>(null);
  const [showAdminCode, setShowAdminCode] = useState(false);

  // Common UI states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');


  // Reset steps and errors when switching portal
  const handleSwitchPortal = (newPortal: PortalType) => {
    setPortal(newPortal);
    setError('');
    setDeptStep('code');
    setDeptCode('');
    setDeptVerification(null);
    setSelectedDept('');
    setAdminStep('code');
    setAdminCode('');
    setAdminVerification(null);
  };

  // ─────────────────────────────────────────────────────────────
  // DEPARTMENT FLOW HANDLERS
  // ─────────────────────────────────────────────────────────────

  const handleVerifyDeptCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!deptCode.trim()) {
      setError('Please enter a department access code.');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyAccessCode(deptCode);
      if (!result.valid || result.role !== 'department') {
        setError(result.error || 'Invalid or inactive access code. Please contact your department administrator.');
        setLoading(false);
        return;
      }

      setDeptVerification(result);

      // Check single vs multi department
      const allowedDepts = result.departments && result.departments.length > 0
        ? result.departments
        : (result.departmentId ? [result.departmentId] : []);

      if (allowedDepts.length === 1) {
        setSelectedDept(allowedDepts[0]);
        setDeptStep('welcome');
      } else if (allowedDepts.length > 1) {
        setSelectedDept(allowedDepts[0]);
        setDeptStep('select_dept');
      } else if (result.departmentId) {
        setSelectedDept(result.departmentId);
        setDeptStep('welcome');
      } else {
        setSelectedDept('COMPUTER SCIENCE');
        setDeptStep('welcome');
      }
    } catch (err) {
      console.error('Dept access code error:', err);
      setError('Invalid or inactive access code. Please contact your department administrator.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSelectedDept = () => {
    if (!selectedDept) {
      setError('Please select your department to continue.');
      return;
    }
    setError('');
    setDeptStep('welcome');
  };

  // ─────────────────────────────────────────────────────────────
  // ADMIN FLOW HANDLERS
  // ─────────────────────────────────────────────────────────────

  const handleVerifyAdminCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!adminCode.trim()) {
      setError('Please enter the admin access code.');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyAccessCode(adminCode);
      if (!result.valid || result.role !== 'admin') {
        setError(result.error || 'Invalid or inactive access code. Please contact your college administrator.');
        setLoading(false);
        return;
      }

      setAdminVerification(result);
      setAdminStep('welcome');
    } catch (err) {
      console.error('Admin code error:', err);
      setError('Invalid or inactive access code. Please contact your college administrator.');
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // GOOGLE AUTHENTICATION TRIGGER (FIREBASE POPUP + SUPABASE SYNC)
  // ─────────────────────────────────────────────────────────────

  const triggerGoogleSignIn = async (role: 'student' | 'department' | 'admin', accessCode?: string, department?: string) => {
    setError('');
    setLoading(true);

    // Use prefilled college info from gate (or fall back to verified code info)
    const collegeId = deptVerification?.collegeId || adminVerification?.collegeId || prefilledCollegeId || 'nandha-asc';
    const collegeName = deptVerification?.collegeName || adminVerification?.collegeName || prefilledCollegeName || 'NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)';

    try {
      // 1. Firebase Google Auth Popup
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });

      const result = await signInWithPopup(auth, provider);
      const { user: firebaseUser } = result;

      const email = firebaseUser.email || '';
      
      const domain = email.split('@')[1]?.toLowerCase();
      if (domain !== 'nandhaarts.org') {
        await auth.signOut();
        setError('Access denied. Please use your official @nandhaarts.org account.');
        setLoading(false);
        return;
      }

      const name = firebaseUser.displayName || email.split('@')[0];

      // 2. Synchronize user profile, role, and department with Supabase SQL Database
      const verifiedUser = await syncGoogleUserProfile(
        firebaseUser.uid,
        email,
        name,
        accessCode ? accessCode.toUpperCase().trim() : undefined,
        department,
        collegeId,
        collegeName
      );

      // 3. Complete login and open dashboard
      onLogin(verifiedUser);

    } catch (err: unknown) {
      console.error('Firebase Google Sign-In error:', err);
      if (err instanceof Error) {
        if (err.message.includes('popup-closed-by-user') || err.message.includes('cancelled-popup-request')) {
          setError('Sign-in cancelled.');
        } else if (err.message.includes('network-request-failed')) {
          setError('Network error. Please check your internet connection and try again.');
        } else {
          // Fallback to Supabase OAuth redirect if popup blocked
          try {
            const pendingState: PendingOAuthState = {
              role,
              accessCode: accessCode ? accessCode.toUpperCase().trim() : undefined,
              selectedDepartment: department,
              collegeId,
              collegeName
            };
            sessionStorage.setItem(PENDING_AUTH_KEY, JSON.stringify(pendingState));
            await supabase.auth.signInWithOAuth({
              provider: 'google',
              options: { redirectTo: window.location.origin }
            });
            return;
          } catch {
            setError('Google sign-in was unsuccessful. Please try again.');
          }
        }
      } else {
        setError('Google sign-in was unsuccessful. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Format department name nicely (e.g. "COMPUTER SCIENCE" -> "Computer Science")
  const formatDeptTitle = (name: string) => {
    if (!name) return 'Department';
    return name
      .toLowerCase()
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Dynamic Background Glow Elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="relative w-full max-w-md z-10">
        {/* App Branding Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-tr from-purple-600 to-indigo-500 rounded-2xl shadow-xl shadow-purple-500/20 mb-3 border border-white/10">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">College Suggestion Portal</h1>
          <p className="text-purple-200/60 text-sm mt-0.5">Sign in using your official Nandha Arts account</p>
          <div className="mt-3 inline-block px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full">
            <p className="text-xs font-medium text-amber-300">Only @nandhaarts.org accounts are permitted.</p>
          </div>
        </div>

        {/* Main Glass Card */}
        <div className="bg-slate-900/80 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/15 p-6 sm:p-8 transition-all">

          {/* Portal Switcher Tabs */}
          <div className="flex bg-slate-950/60 rounded-2xl p-1 mb-6 border border-white/10">
            <button
              type="button"
              onClick={() => handleSwitchPortal('department')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${portal === 'department'
                ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
            >
              <span>🏛️</span>
              <span>Staff / Dept</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPortal('admin')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${portal === 'admin'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
            >
              <span>👨‍💼</span>
              <span>Admin</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPortal('student')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${portal === 'student'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
            >
              <span>👨‍🎓</span>
              <span>Student</span>
            </button>
          </div>

          {/* ───────────────────────────────────────────────────────────── */}
          {/* 1. DEPARTMENT PORTAL FLOW */}
          {/* ───────────────────────────────────────────────────────────── */}
          {portal === 'department' && (
            <div>
              {/* STEP 1: Code Input */}
              {deptStep === 'code' && (
                <div className="space-y-5">
                  <div className="text-center">
                    <div className="w-12 h-12 bg-purple-500/20 text-purple-300 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-purple-500/30">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <h2 className="text-xl font-bold text-white">Department Portal</h2>
                    <p className="text-sm text-purple-200/70 mt-1">Enter Department Access Code</p>
                  </div>

                  <form onSubmit={handleVerifyDeptCode} className="space-y-4">
                    <div>
                      <input
                        type="text"
                        value={deptCode}
                        onChange={(e) => {
                          setDeptCode(e.target.value.toUpperCase());
                          setError('');
                        }}
                        placeholder="e.g. Department access code"
                        className="w-full px-4 py-3.5 bg-slate-950/70 border border-purple-500/30 rounded-2xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-center font-mono tracking-widest text-lg transition-all"
                        required
                        autoFocus
                      />
                      <p className="mt-2 text-xs text-purple-300/60 text-center flex items-center justify-center gap-1">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Department access codes are confidential and provided by the administration.
                      </p>
                    </div>

                    {error && (
                      <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl">
                        <p className="text-red-300 text-xs text-center font-medium">{error}</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading || !deptCode.trim()}
                      className="w-full py-3.5 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold rounded-2xl shadow-lg shadow-purple-600/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          <span>Validating Code...</span>
                        </>
                      ) : (
                        <span>Continue →</span>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* STEP 2: Multi-Department Selection (if code covers multiple depts) */}
              {deptStep === 'select_dept' && deptVerification && (
                <div className="space-y-5">
                  <div className="text-center">
                    <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-emerald-500/30">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Access Verified</span>
                    <h2 className="text-xl font-bold text-white mt-1">Select Your Department</h2>
                    <p className="text-xs text-gray-400 mt-1">Choose from the departments authorized for your code</p>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {(deptVerification.departments || []).map((dept) => (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => setSelectedDept(dept)}
                        className={`w-full p-3.5 rounded-2xl border text-left font-medium text-sm transition-all flex items-center justify-between ${selectedDept === dept
                          ? 'bg-purple-600/30 border-purple-500 text-white shadow-md'
                          : 'bg-slate-950/60 border-white/10 text-gray-300 hover:bg-white/5'
                          }`}
                      >
                        <span>{formatDeptTitle(dept)}</span>
                        {selectedDept === dept && (
                          <span className="text-purple-400 font-bold">✓</span>
                        )}
                      </button>
                    ))}
                  </div>

                  {error && (
                    <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl">
                      <p className="text-red-300 text-xs text-center">{error}</p>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDeptStep('code')}
                      className="py-3 px-4 bg-white/10 hover:bg-white/15 text-gray-300 font-medium rounded-2xl text-sm transition-all"
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmSelectedDept}
                      className="flex-1 py-3 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold rounded-2xl shadow-lg transition-all"
                    >
                      Continue →
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Welcome Screen */}
              {deptStep === 'welcome' && (
                <div className="space-y-6 text-center">
                  <div className="inline-flex p-3 bg-gradient-to-tr from-amber-400/20 to-purple-500/20 rounded-3xl border border-white/10 mb-1">
                    <span className="text-3xl">🎉</span>
                  </div>

                  <div>
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest flex items-center justify-center gap-1 mb-1">
                      <span>✓</span> Access Verified
                    </span>
                    <h2 className="text-2xl font-bold text-white">
                      Welcome to the {formatDeptTitle(selectedDept as string)} Department
                    </h2>
                    <p className="text-sm text-purple-200/70 mt-2">
                      You have successfully verified your department access. Sign in with Google to continue to your dashboard.
                    </p>
                  </div>

                  <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10 text-left flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold text-sm">
                      🏛️
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-gray-400">Department</p>
                      <p className="text-sm font-semibold text-white truncate">{selectedDept}</p>
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl">
                      <p className="text-red-300 text-xs">{error}</p>
                    </div>
                  )}

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => triggerGoogleSignIn('department', deptCode, selectedDept as string)}
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-white hover:bg-gray-100 text-gray-900 font-bold rounded-2xl transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <svg className="animate-spin h-5 w-5 text-gray-900" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                      ) : (
                        <>
                          <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                          </svg>
                          <span>Continue with Google</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeptStep('code')}
                      className="w-full py-2 text-purple-300 hover:text-white text-xs font-medium transition-colors"
                    >
                      ← Change Access Code
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* 2. ADMIN PORTAL FLOW (NO DEPARTMENT SELECTION) */}
          {/* ───────────────────────────────────────────────────────────── */}
          {portal === 'admin' && (
            <div>
              {adminStep === 'code' && (
                <div className="space-y-5">
                  <div className="text-center">
                    <div className="w-12 h-12 bg-amber-500/20 text-amber-300 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-amber-500/30">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <h2 className="text-xl font-bold text-white">Admin Portal</h2>
                    <p className="text-sm text-amber-200/70 mt-1">Enter Admin Access Code</p>
                  </div>

                  <form onSubmit={handleVerifyAdminCode} className="space-y-4">
                    <div>
                      <div className="relative">
                        <input
                          id="admin-access-code"
                          type={showAdminCode ? 'text' : 'password'}
                          value={adminCode}
                          onChange={(e) => {
                            setAdminCode(e.target.value.toUpperCase());
                            setError('');
                          }}
                          placeholder="Enter Admin Secret Code"
                          className="w-full px-4 pr-12 py-3.5 bg-slate-950/70 border border-amber-500/30 rounded-2xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-center font-mono tracking-widest text-lg transition-all"
                          required
                          autoFocus
                        />
                        {/* Eye toggle */}
                        <button
                          type="button"
                          onClick={() => setShowAdminCode(v => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-amber-300 transition-colors p-1.5 rounded-lg hover:bg-white/5"
                          aria-label={showAdminCode ? 'Hide admin code' : 'Show admin code'}
                          title={showAdminCode ? 'Hide' : 'Show'}
                        >
                          {showAdminCode ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-amber-300/60 text-center">
                        Administrative access requires authorized college credentials.
                      </p>
                    </div>

                    {error && (
                      <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl">
                        <p className="text-red-300 text-xs text-center font-medium">{error}</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading || !adminCode.trim()}
                      className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold rounded-2xl shadow-lg shadow-amber-600/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          <span>Verifying Admin Code...</span>
                        </>
                      ) : (
                        <span>Continue →</span>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {adminStep === 'welcome' && (
                <div className="space-y-6 text-center">
                  <div className="inline-flex p-3 bg-emerald-500/20 rounded-3xl border border-emerald-500/30 mb-1">
                    <span className="text-3xl">🛡️</span>
                  </div>

                  <div>
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest flex items-center justify-center gap-1 mb-1">
                      <span>✓</span> Admin Access Verified
                    </span>
                    <h2 className="text-2xl font-bold text-white">Administrator Portal</h2>
                    <p className="text-sm text-gray-300 mt-2">
                      You are authorized as College Administrator. Sign in with your verified Google account to access the administrative controls.
                    </p>
                  </div>

                  {error && (
                    <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl">
                      <p className="text-red-300 text-xs">{error}</p>
                    </div>
                  )}

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => triggerGoogleSignIn('admin', adminCode)}
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-white hover:bg-gray-100 text-gray-900 font-bold rounded-2xl transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <svg className="animate-spin h-5 w-5 text-gray-900" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                      ) : (
                        <>
                          <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                          </svg>
                          <span>Continue with Google</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setAdminStep('code')}
                      className="w-full py-2 text-amber-300 hover:text-white text-xs font-medium transition-colors"
                    >
                      ← Change Admin Code
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* 3. STUDENT PORTAL FLOW */}
          {/* ───────────────────────────────────────────────────────────── */}
          {portal === 'student' && (
            <div className="space-y-6 text-center">
              <div className="w-14 h-14 bg-indigo-500/20 text-indigo-300 rounded-2xl flex items-center justify-center mx-auto mb-1 border border-indigo-500/30">
                <span className="text-2xl">👨‍🎓</span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-white">Student Portal</h2>
                <p className="text-sm text-purple-200/70 mt-1">
                  Submit feedback, upvote campus ideas, and report urgent issues privately.
                </p>
              </div>

              <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-left text-xs text-indigo-200/80 space-y-1.5">
                <p className="font-semibold text-indigo-300">Student Sign-In Benefits:</p>
                <p>• Verified authentic student identity</p>
                <p>• Option to submit public suggestions anonymously</p>
                <p>• Track responses from department coordinators</p>
              </div>

              {error && (
                <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl">
                  <p className="text-red-300 text-xs">{error}</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => triggerGoogleSignIn('student')}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-white hover:bg-gray-100 text-gray-900 font-bold rounded-2xl transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <svg className="animate-spin h-5 w-5 text-gray-900" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                ) : (
                  <>
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    <span>Sign In with Google</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>


      </div>
    </div>
  );
};

export default Login;

