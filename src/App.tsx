import React, { useState, useEffect, useRef } from 'react';
import { Suggestion, User, UserRole, PrivateComplaint } from './types';
import { 
  getSuggestions, 
  getPrivateComplaints, 
  getCurrentUser, 
  setCurrentUser, 
  clearCurrentUser, 
  upvoteSuggestion,
  getUserByUid,
  getUserByEmail,
  syncGoogleUserProfile
} from './utils/storage';
import { supabase } from './config/supabaseClient';
import Login, { PENDING_AUTH_KEY, PendingOAuthState } from './components/Login';
import Header from './components/Header';
import StudentView from './components/StudentView';
import AdminDashboard from './components/AdminDashboard';
import DepartmentDashboard from './components/DepartmentDashboard';
import CollegeAccessGate from './components/CollegeAccessGate';

// View types based on user role
type ViewType = UserRole | 'public';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<ViewType>('student');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [privateComplaints, setPrivateComplaints] = useState<PrivateComplaint[]>([]);
  const [loading, setLoading] = useState(true);

  // College access gate state — shown before Login
  const [collegeVerified, setCollegeVerified] = useState(false);
  const [gateCollegeId, setGateCollegeId] = useState<string>('nandha-asc');
  const [gateCollegeName, setGateCollegeName] = useState<string>('NANDHA ARTS AND SCIENCE COLLEGE (Autonomous)');

  // Keep a ref so the realtime callbacks can always access the current user
  const userRef = useRef<User | null>(null);

  // ── 1. Initial Local State & Supabase OAuth Session Listener ────────────────
  useEffect(() => {
    // Initial local cache for instant UI
    const savedUser = getCurrentUser();
    if (savedUser) {
      setUser(savedUser);
      userRef.current = savedUser;
      setCurrentView(savedUser.role);
    }

    // Process Supabase Auth session & Google OAuth Redirects
    const initAuthSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) console.warn('Supabase getSession note:', error);

        if (session?.user) {
          await handleSupabaseSessionUser(session.user);
        }
      } catch (err) {
        console.error('Error loading Supabase auth session:', err);
      } finally {
        setLoading(false);
      }
    };

    initAuthSession();

    // Listen to Supabase Auth State changes
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user && (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION')) {
        await handleSupabaseSessionUser(session.user);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        userRef.current = null;
        clearCurrentUser();
        setCurrentView('student');
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Helper to handle Supabase Session User with server-side authorization check
  const handleSupabaseSessionUser = async (authUser: { id: string; email?: string; user_metadata?: Record<string, any> }) => {
    const email = authUser.email || '';
    
    // Domain Restriction Verification
    const domain = email.split('@')[1]?.toLowerCase();
    if (domain !== 'nandhaarts.org') {
      await supabase.auth.signOut();
      clearCurrentUser();
      setUser(null);
      userRef.current = null;
      setCurrentView('student');
      return;
    }

    const name = authUser.user_metadata?.full_name || authUser.user_metadata?.name || email.split('@')[0];

    // Check if there was a pending access code verification in sessionStorage
    let pendingState: PendingOAuthState | null = null;
    const pendingRaw = sessionStorage.getItem(PENDING_AUTH_KEY);
    if (pendingRaw) {
      try {
        pendingState = JSON.parse(pendingRaw);
      } catch (e) {
        console.error('Error parsing pending auth state:', e);
      }
    }

    let verifiedUser: User | null = null;

    if (pendingState) {
      // Server-side profile sync & role validation using pending access code
      verifiedUser = await syncGoogleUserProfile(
        authUser.id,
        email,
        name,
        pendingState.accessCode,
        pendingState.selectedDepartment,
        pendingState.collegeId,
        pendingState.collegeName
      );
      sessionStorage.removeItem(PENDING_AUTH_KEY);
    } else {
      // Re-verify from trusted Supabase database table
      verifiedUser = await getUserByUid(authUser.id) || await getUserByEmail(email);
      if (!verifiedUser) {
        // First-time direct Google login without code defaults to student
        verifiedUser = await syncGoogleUserProfile(authUser.id, email, name);
      }
    }

    if (verifiedUser) {
      setUser(verifiedUser);
      userRef.current = verifiedUser;
      setCurrentUser(verifiedUser);
      // Route to authorized dashboard
      setCurrentView(verifiedUser.role);
    }
  };

  // Refresh data when user changes
  useEffect(() => {
    userRef.current = user;
    if (user) {
      // Route protection check: ensure view is allowed for user role
      if (user.role === 'student' && currentView === 'admin') {
        setCurrentView('public'); // Students can only view public admin view in read-only
      } else if (user.role === 'department' && currentView === 'admin') {
        setCurrentView('department');
      }
      refreshData();
    }
  }, [user, currentView]);

  // ── Supabase Realtime — live sync when rows are deleted/inserted/updated ──
  useEffect(() => {
    // Subscribe to changes on both tables (college-filtered on the client side)
    const channel = supabase
      .channel('db-changes')
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'suggestions' },
        (payload) => {
          // Remove the deleted suggestion from state immediately
          setSuggestions((prev) => prev.filter((s) => s.id !== payload.old.id));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'private_complaints' },
        (payload) => {
          // Remove the deleted complaint from state immediately
          setPrivateComplaints((prev) => prev.filter((c) => c.id !== payload.old.id));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'suggestions' },
        () => {
          // Re-fetch so new suggestions appear (respects college filter)
          if (userRef.current) refreshData();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'suggestions' },
        () => {
          if (userRef.current) refreshData();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'private_complaints' },
        () => {
          // Re-fetch so new private complaints appear for admin (respects college filter)
          if (userRef.current && userRef.current.role === 'admin') refreshData();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'private_complaints' },
        () => {
          if (userRef.current) refreshData();
        }
      )
      .subscribe();

    // Cleanup subscription when component unmounts
    return () => {
      supabase.removeChannel(channel);
    };
  }, []); // runs once — the ref keeps state access current

  // Refresh all data - filtered by college
  const refreshData = async () => {
    if (userRef.current) {
      try {
        const isAdmin = userRef.current.role === 'admin';
        const [sugs, complaints] = await Promise.all([
          getSuggestions(userRef.current.collegeId),
          isAdmin ? getPrivateComplaints(userRef.current.collegeId) : Promise.resolve([])
        ]);
        setSuggestions(sugs);
        setPrivateComplaints(complaints);
      } catch (error) {
        console.error('Error fetching data from database:', error);
      }
    } else {
      setSuggestions([]);
      setPrivateComplaints([]);
    }
  };

  // Handle login - user profile already has college info from Login component
  const handleLogin = (userProfile: User) => {
    setUser(userProfile);
    setCurrentUser(userProfile);
    setCurrentView(userProfile.role);
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      sessionStorage.removeItem(PENDING_AUTH_KEY);
      const { signOut } = await import('firebase/auth');
      const { auth } = await import('./config/firebase');
      await signOut(auth);
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Logout error:', err);
    }
    setUser(null);
    userRef.current = null;
    clearCurrentUser();
    setCurrentView('student');
  };

  // Handle view change
  const handleViewChange = (view: ViewType) => {
    setCurrentView(view);
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
          </div>
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  // Not logged in — show college gate first, then login
  if (!user) {
    if (!collegeVerified) {
      return (
        <CollegeAccessGate
          onVerified={(id, name) => {
            setGateCollegeId(id);
            setGateCollegeName(name);
            setCollegeVerified(true);
          }}
        />
      );
    }
    return (
      <Login
        onLogin={handleLogin}
        prefilledCollegeId={gateCollegeId}
        prefilledCollegeName={gateCollegeName}
      />
    );
  }

  const publicSuggestions = suggestions.filter(s => s.academicType !== 'department');

  // Render based on user role and current view
  return (
    <div className="min-h-screen">
      <Header
        user={user}
        currentView={currentView}
        onViewChange={handleViewChange}
        onLogout={handleLogout}
      />

      {/* Student View */}
      {user.role === 'student' && currentView === 'student' && (
        <StudentView
          user={user}
          suggestions={suggestions}
          onUpdate={refreshData}
        />
      )}

      {/* Student viewing Admin Dashboard (Read-only) */}
      {user.role === 'student' && currentView === 'public' && (
        <AdminDashboard
          user={user}
          suggestions={publicSuggestions}
          privateComplaints={[]} // Students can't see private complaints
          onUpdate={refreshData}
          readOnly={true}
        />
      )}

      {/* Admin Dashboard */}
      {user.role === 'admin' && (
        <AdminDashboard
          user={user}
          suggestions={publicSuggestions}
          privateComplaints={privateComplaints}
          onUpdate={refreshData}
        />
      )}

      {/* Department Dashboard */}
      {user.role === 'department' && currentView === 'department' && (
        <DepartmentDashboard
          user={user}
          suggestions={suggestions}
          onUpdate={refreshData}
        />
      )}

      {/* Department viewing Public suggestions */}
      {user.role === 'department' && currentView === 'public' && (
        <PublicView
          user={user}
          suggestions={publicSuggestions}
          onUpdate={refreshData}
        />
      )}
    </div>
  );
};

// Public View Component for Department users
import { CATEGORY_ICONS, STATUS_COLORS } from './utils/constants';

interface PublicViewProps {
  user: User;
  suggestions: Suggestion[];
  onUpdate: () => void;
}

const PublicView: React.FC<PublicViewProps> = ({ user, suggestions, onUpdate }) => {
  const handleUpvote = async (id: string) => {
    await upvoteSuggestion(id, user.uid);
    onUpdate();
  };

  const categoryIcons = CATEGORY_ICONS;
  const statusColors = STATUS_COLORS;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 py-6 px-4">
      <div className="max-w-4xl mx-auto">
        {/* College Badge */}
        <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-4 mb-6 border border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-emerald-600 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div>
              <p className="text-xs text-green-400 font-medium">College</p>
              <p className="text-white font-semibold">{user.collegeName}</p>
            </div>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-xl rounded-3xl shadow-xl p-6 mb-6 border border-white/20">
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <span className="w-10 h-10 bg-gradient-to-br from-purple-400 to-indigo-500 rounded-xl flex items-center justify-center text-white">
              🌐
            </span>
            Public Suggestions
          </h1>
          <p className="text-gray-400 mt-1">View and vote on public suggestions from your college</p>
        </div>

        <div className="space-y-4">
          {suggestions.length === 0 ? (
            <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-12 text-center shadow-xl border border-white/20">
              <div className="text-6xl mb-4">📭</div>
              <h3 className="text-xl font-bold text-white mb-2">No Public Suggestions</h3>
              <p className="text-gray-400">No public suggestions available yet</p>
            </div>
          ) : (
            suggestions.map(s => (
              <div key={s.id} className="bg-white/10 backdrop-blur-xl rounded-2xl p-5 shadow-lg border border-white/20 hover:bg-white/15 transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg">{categoryIcons[s.category]}</span>
                      <span className="text-sm font-medium text-gray-300 capitalize">{s.category}</span>
                      <span className={`text-xs px-2 py-1 rounded-full ${statusColors[s.status]}`}>
                        {s.status}
                      </span>
                    </div>
                    <p className="text-white mb-2">{s.text}</p>
                    <div className="flex items-center gap-3 text-sm text-gray-400">
                      <span>{s.isAnonymous ? '👤 Anonymous' : `👤 ${s.submitterName}`}</span>
                      <span>📅 {s.date}</span>
                    </div>
                    {s.response && (
                      <div className="mt-3 p-3 bg-green-500/10 rounded-xl border border-green-500/30">
                        <div className="text-xs font-medium text-green-400 mb-1">Admin Response:</div>
                        <p className="text-sm text-green-300">{s.response}</p>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => handleUpvote(s.id)}
                    disabled={s.upvotedBy.includes(user.uid)}
                    className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                      s.upvotedBy.includes(user.uid)
                        ? 'bg-purple-500/20 text-purple-400'
                        : 'bg-white/5 hover:bg-purple-500/20 text-gray-400 hover:text-purple-400'
                    }`}
                  >
                    <span className="text-xl">👍</span>
                    <span className="font-bold">{s.upvotes}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
