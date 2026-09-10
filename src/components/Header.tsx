import React from 'react';
import { User, UserRole } from '../types';

interface HeaderProps {
  user: User;
  currentView: UserRole | 'public';
  onViewChange: (view: UserRole | 'public') => void;
  onLogout: () => void;
}

const Header: React.FC<HeaderProps> = ({ user, currentView, onViewChange, onLogout }) => {
  return (
    <header className="bg-gradient-to-r from-slate-900 via-purple-900 to-slate-900 border-b border-white/10 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          {/* Logo & College Info */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Suggestion Box</h1>
              <p className="text-xs text-gray-400">{user.collegeName}</p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex items-center gap-2">
            {/* Student can see their portal + admin view */}
            {user.role === 'student' && (
              <>
                <button
                  onClick={() => onViewChange('student')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${
                    currentView === 'student'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="hidden sm:inline">📝 Submit</span>
                  <span className="sm:hidden">📝</span>
                </button>
                <button
                  onClick={() => onViewChange('public')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${
                    currentView === 'public'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="hidden sm:inline">👁️ Admin View</span>
                  <span className="sm:hidden">👁️</span>
                </button>
              </>
            )}

            {/* Department sees their dashboard + public view */}
            {user.role === 'department' && (
              <>
                <button
                  onClick={() => onViewChange('department')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${
                    currentView === 'department'
                      ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="hidden sm:inline">🏛️ Department</span>
                  <span className="sm:hidden">🏛️</span>
                </button>
                <button
                  onClick={() => onViewChange('public')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${
                    currentView === 'public'
                      ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="hidden sm:inline">🌐 Public</span>
                  <span className="sm:hidden">🌐</span>
                </button>
              </>
            )}

            {/* Admin sees admin dashboard only */}
            {user.role === 'admin' && (
              <button
                onClick={() => onViewChange('admin')}
                className={`px-4 py-2 rounded-xl font-medium transition-all ${
                  currentView === 'admin'
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="hidden sm:inline">👨‍💼 Admin Dashboard</span>
                <span className="sm:hidden">👨‍💼</span>
              </button>
            )}

            {/* User badge */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
              <span className="text-lg">
                {user.role === 'student' ? '🎓' : user.role === 'department' ? '🏛️' : '👨‍💼'}
              </span>
              <span className="text-sm text-gray-300 capitalize">
                {user.role === 'department' ? user.department : user.name}
              </span>
            </div>

            {/* Logout */}
            <button
              onClick={onLogout}
              className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all"
              title="Logout"
              aria-label="Logout"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
