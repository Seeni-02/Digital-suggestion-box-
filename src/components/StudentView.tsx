import React, { useState, useEffect, useCallback } from 'react';
import { Suggestion, Category, AcademicType, Department, Year, DEPARTMENTS, YEARS, User } from '../types';
import { addSuggestion, upvoteSuggestion, checkSuggestionRateLimit } from '../utils/storage';
import { formatTimestamp, formatCooldownTime } from '../utils/similarity';
import { containsUrlOrMedia } from '../utils/validation';
import { correctTone } from '../utils/toneAgent';
import VoiceInput from './VoiceInput';
import PrivateComplaintModal from './PrivateComplaintModal';
import ToneToast from './ToneToast';

import { CATEGORY_ICONS, STATUS_COLORS } from '../utils/constants';

interface StudentViewProps {
  user: User;
  suggestions: Suggestion[];
  onUpdate: () => void;
}

type Tab = 'submit' | 'public' | 'my';

const StudentView: React.FC<StudentViewProps> = ({ user, suggestions, onUpdate }) => {
  const [activeTab, setActiveTab] = useState<Tab>('submit');
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Category | ''>('');
  const [academicType, setAcademicType] = useState<AcademicType | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [year, setYear] = useState<Year | ''>('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPrivateModal, setShowPrivateModal] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // 24-Hour Rate Limit Status
  const rateLimit = checkSuggestionRateLimit(user.email);

  // Tone Agent toast state
  const [showToneToast, setShowToneToast] = useState(false);
  const [toneCorrections, setToneCorrections] = useState<{ match: string; replacement: string; category: string }[]>([]);
  const [toneToxicityScore, setToneToxicityScore] = useState(0);
  const handleToneToastClose = useCallback(() => setShowToneToast(false), []);

  // Auto-correct text tone in background (debounced) — Jigsaw Tone Agent
  useEffect(() => {
    if (!text.trim()) return;

    const handler = setTimeout(() => {
      const result = correctTone(text);
      if (result.hasCorrections) {
        setText(result.correctedText);
        setToneCorrections(result.corrections.map(c => ({ match: c.match, replacement: c.replacement, category: c.category })));
        setToneToxicityScore(result.toxicityScore);
        setShowToneToast(true);
      }
    }, 800); // 800ms debounce

    return () => clearTimeout(handler);
  }, [text]);

  // Filter suggestions
  const publicSuggestions = suggestions.filter(s =>
    s.academicType !== 'department' || !s.department
  );

  const mySuggestions = suggestions.filter(s =>
    s.submitterEmail === user.email
  );

  const handleSubmit = async () => {
    if (!text.trim() || !category) return;

    if (category === 'academic' && !academicType) return;
    if (academicType === 'department' && (!department || !year)) return;

    if (containsUrlOrMedia(text)) {
      setSubmitError('URLs, links, and media files are not allowed.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      const sanitizedText = correctTone(text).correctedText;

      await addSuggestion({
        text: sanitizedText.trim(),
        category,
        academicType: category === 'academic' ? academicType as AcademicType : undefined,
        department: academicType === 'department' ? department as Department : undefined,
        year: academicType === 'department' ? year as Year : undefined,
        isAnonymous,
        submitterEmail: user.email,
        submitterName: isAnonymous ? 'Anonymous' : user.name,
        collegeId: user.collegeId,
      });

      setText('');
      setCategory('');
      setAcademicType('');
      setDepartment('');
      setYear('');
      setIsAnonymous(false);
      setShowSuccessMessage(true);
      setTimeout(() => setShowSuccessMessage(false), 4000);
      onUpdate();
      setActiveTab('my');
    } catch (error: unknown) {
      console.error('Error adding suggestion:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit suggestion. Please check your database connection and try again.';
      setSubmitError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (id: string) => {
    await upvoteSuggestion(id, user.uid);
    onUpdate();
  };

  const handleVoiceInput = (transcript: string) => {
    setText(prev => prev + (prev ? ' ' : '') + transcript);
  };

  const handlePrivateSuccess = () => {
    setShowSuccessMessage(true);
    setTimeout(() => setShowSuccessMessage(false), 4000);
    onUpdate();
  };

  const categoryIcons = CATEGORY_ICONS;
  const statusColors = STATUS_COLORS;

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 py-6 px-4">
      <div className="max-w-4xl mx-auto">

        {/* Success Message for Suggestion Submission */}
        {showSuccessMessage && (
          <div className="mb-4 p-4 bg-green-100 border border-green-300 rounded-2xl flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-green-800">Suggestion Submitted Successfully! ✅</p>
              <p className="text-sm text-green-600">Your suggestion has been recorded. You can view it in "My Suggestions".</p>
            </div>
          </div>
        )}

        {/* Header with Private Button */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-2 bg-white/80 backdrop-blur rounded-2xl p-2 shadow-lg flex-1 mr-3">
            {[
              { id: 'submit', label: 'Submit', icon: '✏️' },
              { id: 'public', label: 'Public', icon: '🌐', count: publicSuggestions.length },
              { id: 'my', label: 'My Suggestions', icon: '📋', count: mySuggestions.length }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as Tab)}
                className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${activeTab === tab.id
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg'
                  : 'text-gray-600 hover:bg-amber-50'
                  }`}
              >
                <span>{tab.icon}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-white/20' : 'bg-amber-100'
                    }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Private Button - Prominent */}
          <button
            onClick={() => setShowPrivateModal(true)}
            className="py-3 px-5 bg-gradient-to-r from-red-600 to-red-700 text-white font-semibold rounded-2xl shadow-lg hover:from-red-700 hover:to-red-800 transition-all flex items-center gap-2 animate-pulse hover:animate-none"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <span className="hidden sm:inline">Private</span>
          </button>
        </div>

        {/* Submit Tab */}
        {activeTab === 'submit' && (
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-xl p-6 border border-amber-100">
            <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
              <span className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center text-white">
                ✏️
              </span>
              Submit Your Suggestion
            </h2>

            {/* 24-Hour Rate Limit Banner */}
            {!rateLimit.allowed && (
              <div className="mb-6 p-4 bg-amber-100 border border-amber-300 rounded-2xl flex items-center gap-3 text-amber-900">
                <div className="w-10 h-10 bg-amber-500 rounded-full flex items-center justify-center text-white flex-shrink-0 text-xl">
                  ⏳
                </div>
                <div>
                  <h4 className="font-semibold text-amber-900">24-Hour Rate Limit Active</h4>
                  <p className="text-sm text-amber-800">
                    You have already submitted a suggestion recently. You can submit your next suggestion in{' '}
                    <span className="font-bold underline">{formatCooldownTime(rateLimit.remainingMs || 0)}</span>.
                  </p>
                </div>
              </div>
            )}

            {/* Text Input with Voice */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Describe your suggestion
              </label>
              <div className="relative">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={!rateLimit.allowed}
                  placeholder={!rateLimit.allowed ? "Rate limit reached. Please wait for the cooldown timer." : "Share your feedback, suggestions, or concerns..."}
                  className="w-full p-4 pr-14 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none h-32 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <div className="absolute right-3 bottom-3">
                  <VoiceInput onTranscript={handleVoiceInput} />
                </div>
              </div>
            </div>

            {/* Category Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">Select Category</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(['academic', 'infrastructure', 'canteen', 'transport'] as Category[]).map(cat => (
                  <button
                    key={cat}
                    disabled={!rateLimit.allowed}
                    onClick={() => {
                      setCategory(cat);
                      setAcademicType('');
                      setDepartment('');
                      setYear('');
                    }}
                    className={`p-4 rounded-2xl border-2 transition-all disabled:opacity-50 ${category === cat
                      ? 'border-amber-500 bg-amber-50 shadow-lg scale-[1.02]'
                      : 'border-gray-200 hover:border-amber-300 bg-white'
                      }`}
                  >
                    <div className="text-2xl mb-2">{categoryIcons[cat]}</div>
                    <div className="text-sm font-medium capitalize text-gray-700">{cat}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Academic Subcategory */}
            {category === 'academic' && (
              <div className="mb-6 p-4 bg-amber-50 rounded-2xl border border-amber-200">
                <label className="block text-sm font-medium text-gray-700 mb-3">Academic Type</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      setAcademicType('overall');
                      setDepartment('');
                      setYear('');
                    }}
                    className={`p-4 rounded-xl border-2 transition-all ${academicType === 'overall'
                      ? 'border-amber-500 bg-white shadow-md'
                      : 'border-gray-200 bg-white hover:border-amber-300'
                      }`}
                  >
                    <div className="text-xl mb-1">🏫</div>
                    <div className="font-medium text-gray-700">Overall</div>
                    <div className="text-xs text-gray-500">College-wide issue</div>
                  </button>
                  <button
                    onClick={() => setAcademicType('department')}
                    className={`p-4 rounded-xl border-2 transition-all ${academicType === 'department'
                      ? 'border-amber-500 bg-white shadow-md'
                      : 'border-gray-200 bg-white hover:border-amber-300'
                      }`}
                  >
                    <div className="text-xl mb-1">🎓</div>
                    <div className="font-medium text-gray-700">Department</div>
                    <div className="text-xs text-gray-500">Dept-specific issue</div>
                  </button>
                </div>

                {/* Department Selection */}
                {academicType === 'department' && (
                  <div className="mt-4 space-y-3">
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as Department)}
                      className="w-full p-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">Select Department</option>
                      {DEPARTMENTS.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                    <select
                      value={year}
                      onChange={(e) => setYear(e.target.value as Year)}
                      className="w-full p-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">Select Year</option>
                      {YEARS.map(y => (
                        <option key={y} value={y}>Year {y}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Anonymous Toggle */}
            <div className="mb-6">
              <label className="flex items-center gap-3 cursor-pointer p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  disabled={!rateLimit.allowed}
                  className="w-5 h-5 text-amber-500 border-gray-300 rounded focus:ring-amber-500"
                />
                <div>
                  <span className="font-medium text-gray-700">Submit Anonymously</span>
                  <p className="text-xs text-gray-500">Your name will be hidden from others</p>
                </div>
              </label>
            </div>

            {/* Submit Error */}
            {submitError && (
              <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded-xl flex items-center gap-2">
                <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-red-700 text-sm">{submitError}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              onClick={handleSubmit}
              disabled={!rateLimit.allowed || !text.trim() || !category || (category === 'academic' && !academicType) || (academicType === 'department' && (!department || !year)) || submitting}
              className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold rounded-2xl shadow-lg hover:from-amber-600 hover:to-orange-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                  </svg>
                  Submitting...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  Submit Suggestion
                </>
              )}
            </button>
          </div>
        )}

        {/* Public Tab */}
        {activeTab === 'public' && (
          <div className="space-y-4">
            {publicSuggestions.length === 0 ? (
              <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-12 text-center">
                <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-4xl">📭</span>
                </div>
                <h3 className="text-xl font-semibold text-gray-700 mb-2">No public suggestions yet</h3>
                <p className="text-gray-500">Be the first to submit a suggestion!</p>
              </div>
            ) : (
              publicSuggestions.map(suggestion => (
                <div key={suggestion.id} className="bg-white/80 backdrop-blur rounded-2xl shadow-lg p-5 border border-amber-100">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">{categoryIcons[suggestion.category]}</span>
                        <span className="text-sm font-medium text-gray-600 capitalize">{suggestion.category}</span>
                        <span className={`text-xs px-2 py-1 rounded-full border ${statusColors[suggestion.status]}`}>
                          {suggestion.status}
                        </span>
                      </div>
                      <p className="text-gray-800 mb-3">{suggestion.text}</p>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span>{suggestion.submitterName}</span>
                        <span>•</span>
                        <span>🕒 {formatTimestamp(suggestion.date, suggestion.createdAt)}</span>
                      </div>
                      {suggestion.response && (
                        <div className="mt-3 p-3 bg-green-50 rounded-xl border border-green-200">
                          <p className="text-sm font-medium text-green-700 mb-1">Admin Response:</p>
                          <p className="text-sm text-green-800">{suggestion.response}</p>
                          {suggestion.respondedAt && (
                            <p className="text-xs text-green-600 mt-1">Responded by {suggestion.respondedBy}</p>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleUpvote(suggestion.id)}
                      disabled={suggestion.upvotedBy.includes(user.uid)}
                      className={`flex flex-col items-center p-3 rounded-xl transition-all ${suggestion.upvotedBy.includes(user.uid)
                        ? 'bg-amber-100 text-amber-600'
                        : 'bg-gray-100 text-gray-600 hover:bg-amber-50 hover:text-amber-600'
                        }`}
                    >
                      <svg className="w-6 h-6" fill={suggestion.upvotedBy.includes(user.uid) ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                      <span className="text-sm font-bold">{suggestion.upvotes}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* My Suggestions Tab */}
        {activeTab === 'my' && (
          <div className="space-y-4">
            {mySuggestions.length === 0 ? (
              <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-12 text-center">
                <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-4xl">📝</span>
                </div>
                <h3 className="text-xl font-semibold text-gray-700 mb-2">No suggestions submitted yet</h3>
                <p className="text-gray-500">Your submitted suggestions will appear here</p>
                <button
                  onClick={() => setActiveTab('submit')}
                  className="mt-4 px-6 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 transition-colors"
                >
                  Submit Your First Suggestion
                </button>
              </div>
            ) : (
              mySuggestions.map(suggestion => (
                <div key={suggestion.id} className="bg-white/80 backdrop-blur rounded-2xl shadow-lg p-5 border border-amber-100">
                  <div className="flex items-start gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className="text-lg">{categoryIcons[suggestion.category]}</span>
                        <span className="text-sm font-medium text-gray-600 capitalize">{suggestion.category}</span>
                        {suggestion.academicType === 'department' && suggestion.department && (
                          <span className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded-full">
                            {suggestion.department} - Year {suggestion.year}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-1 rounded-full border ${statusColors[suggestion.status]}`}>
                          {suggestion.status}
                        </span>
                      </div>
                      <p className="text-gray-800 mb-3">{suggestion.text}</p>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span>🕒 {formatTimestamp(suggestion.date, suggestion.createdAt)}</span>
                        <span>•</span>
                        <span>👍 {suggestion.upvotes} upvotes</span>
                      </div>
                      {suggestion.response && (
                        <div className="mt-3 p-3 bg-green-50 rounded-xl border border-green-200">
                          <p className="text-sm font-medium text-green-700 mb-1">✅ Admin Response:</p>
                          <p className="text-sm text-green-800">{suggestion.response}</p>
                          {suggestion.respondedAt && (
                            <p className="text-xs text-green-600 mt-1">Responded by {suggestion.respondedBy}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Private Complaint Modal */}
      <PrivateComplaintModal
        isOpen={showPrivateModal}
        onClose={() => setShowPrivateModal(false)}
        userEmail={user.email}
        collegeId={user.collegeId}
        onSuccess={handlePrivateSuccess}
      />

      {/* Tone Agent Toast Notification */}
      <ToneToast
        show={showToneToast}
        corrections={toneCorrections}
        toxicityScore={toneToxicityScore}
        onClose={handleToneToastClose}
      />
    </div>
  );
};

export default StudentView;
