import React, { useState } from 'react';
import { verifyCollegeCode, verifyAccessCode } from '../services/collegeService';

interface CollegeAccessGateProps {
  onVerified: (collegeId: string, collegeName: string) => void;
}

const CollegeAccessGate: React.FC<CollegeAccessGateProps> = ({ onVerified }) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showCode, setShowCode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError('Please enter your college access code.');
      return;
    }

    setLoading(true);
    try {
      // First try verifyCollegeCode (college-level code)
      const college = await verifyCollegeCode(trimmed);
      if (college && college.isActive) {
        onVerified(college.id, college.name);
        return;
      }

      // Fallback: try verifyAccessCode — any valid access code reveals the college
      const result = await verifyAccessCode(trimmed);
      if (result.valid && result.collegeId && result.collegeName) {
        onVerified(result.collegeId, result.collegeName);
        return;
      }

      setError('Invalid college access code. Please contact your college administration.');
    } catch (err) {
      console.error('College gate verification error:', err);
      setError('Unable to verify code. Please check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated Background Glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-indigo-600/15 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-purple-600/15 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-72 h-72 bg-cyan-500/8 rounded-full blur-3xl" />
        {/* Decorative grid lines */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <div className="relative w-full max-w-md z-10">
        {/* Logo / Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex flex-col items-center gap-3">
            {/* Icon cluster */}
            <div className="relative">
              <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-500/40 border border-white/10">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-lg flex items-center justify-center shadow-lg border border-white/20">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
            </div>

            <div>
              <h1 className="text-3xl font-bold text-white tracking-tight leading-tight">
                College Suggestion Portal
              </h1>
              <p className="text-indigo-300/70 text-sm mt-1.5 font-medium">
                Secure · Anonymous · Campus Feedback
              </p>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-slate-900/70 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/10 p-7 sm:p-9">
          {/* Header */}
          <div className="text-center mb-7">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500/15 border border-indigo-500/30 rounded-full mb-4">
              <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">
                Step 1 of 2 · College Verification
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">Enter Your College Access Code</h2>
            <p className="text-sm text-gray-400 mt-2 leading-relaxed">
              Your institution's unique access code is required to continue.
              Contact your college administration if you don't have it.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Code Input */}
            <div className="relative">
              {/* Lock icon on left */}
              <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                <svg className="w-5 h-5 text-indigo-400/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>

              <input
                id="college-access-code"
                type={showCode ? 'text' : 'password'}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="Enter College Access Code"
                className="w-full pl-12 pr-14 py-4 bg-slate-950/60 border border-indigo-500/25 rounded-2xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono tracking-widest text-base transition-all hover:border-indigo-500/40"
                required
                autoFocus
                autoComplete="off"
              />

              {/* Eye toggle on right */}
              <button
                type="button"
                onClick={() => setShowCode(v => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-indigo-300 transition-colors p-1 rounded-lg hover:bg-white/5"
                aria-label={showCode ? 'Hide code' : 'Show code'}
                title={showCode ? 'Hide code' : 'Show code'}
              >
                {showCode ? (
                  /* Eye-off */
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  /* Eye */
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-3 p-3.5 bg-red-500/15 border border-red-500/35 rounded-xl">
                <svg className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-red-300 text-sm font-medium">{error}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              id="college-gate-submit"
              type="submit"
              disabled={loading || !code.trim()}
              className="w-full py-4 px-6 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 bg-size-200 hover:bg-pos-100 text-white font-bold rounded-2xl shadow-xl shadow-indigo-600/30 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 hover:shadow-indigo-600/50 hover:scale-[1.01] active:scale-[0.99]"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Verifying College Code...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Verify & Enter Portal</span>
                </>
              )}
            </button>
          </form>

          {/* Info Footer */}
          <div className="mt-6 pt-5 border-t border-white/8">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-xs font-semibold text-amber-400 mb-0.5">Don't have a code?</p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Contact your college's Student Affairs office or IT department to get your institution's unique portal access code.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Feature badges */}
        <div className="flex items-center justify-center gap-6 mt-6">
          {[
            { icon: '🔒', label: 'End-to-End Secure' },
            { icon: '👤', label: 'Anonymous Option' },
            { icon: '⚡', label: 'Real-time Updates' },
          ].map(f => (
            <div key={f.label} className="flex items-center gap-1.5">
              <span className="text-sm">{f.icon}</span>
              <span className="text-xs text-gray-500 font-medium">{f.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CollegeAccessGate;
