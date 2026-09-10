import React, { useState, useMemo } from 'react';
import { Suggestion, Status, Year, YEARS, User, ItemGroup } from '../types';
import { updateSuggestion, upvoteSuggestion } from '../utils/storage';
import { formatTimestamp, groupSimilarItems } from '../utils/similarity';
import { CATEGORY_ICONS, STATUS_COLORS } from '../utils/constants';

interface DepartmentDashboardProps {
  user: User;
  suggestions: Suggestion[];
  onUpdate: () => void;
}

type Tab = 'private' | 'public';
type ViewMode = 'individual' | 'grouped';

const DepartmentDashboard: React.FC<DepartmentDashboardProps> = ({ user, suggestions, onUpdate }) => {
  const [activeTab, setActiveTab] = useState<Tab>('private');
  const [viewMode, setViewMode] = useState<ViewMode>('individual');
  const [filterYear, setFilterYear] = useState<Year | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<Status | 'all'>('all');
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Group batch response state
  const [respondingToGroup, setRespondingToGroup] = useState<string | null>(null);
  const [groupResponseText, setGroupResponseText] = useState('');
  const [groupTargetStatus, setGroupTargetStatus] = useState<Status>('reviewed');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Department-specific suggestions
  const deptSuggestions = useMemo(() => {
    return suggestions.filter(s => 
      s.academicType === 'department' && s.department === user.department
    );
  }, [suggestions, user.department]);

  // Public suggestions (for viewing & voting)
  const publicSuggestions = useMemo(() => {
    return suggestions.filter(s => 
      s.academicType !== 'department' || !s.department
    );
  }, [suggestions]);

  // Apply filters to department suggestions
  const filteredDept = useMemo(() => {
    return deptSuggestions.filter(s => {
      if (filterYear !== 'all' && s.year !== filterYear) return false;
      if (filterStatus !== 'all' && s.status !== filterStatus) return false;
      return true;
    });
  }, [deptSuggestions, filterYear, filterStatus]);

  // Grouped department suggestions with memoization
  const groupedDeptSuggestions = useMemo(() => {
    return groupSimilarItems(
      filteredDept,
      s => s.text,
      s => (s.year ? `Year ${s.year}` : undefined)
    );
  }, [filteredDept]);

  const handleBatchDeptResponse = async (cluster: ItemGroup<Suggestion>) => {
    if (!groupResponseText.trim()) return;
    try {
      await Promise.all(
        cluster.items.map(item =>
          updateSuggestion(item.id, {
            status: groupTargetStatus,
            response: groupResponseText.trim(),
            respondedBy: user.name,
            respondedAt: new Date().toISOString()
          })
        )
      );
      setRespondingToGroup(null);
      setGroupResponseText('');
      onUpdate();
    } catch (error) {
      console.error('Error batch responding to dept suggestions:', error);
    }
  };

  const handleStatusChange = async (id: string, status: Status) => {
    try {
      await updateSuggestion(id, { status });
      onUpdate();
    } catch (error) {
      console.error('Error changing suggestion status:', error);
    }
  };

  const handleResponse = async (id: string) => {
    if (!responseText.trim()) return;
    try {
      await updateSuggestion(id, {
        status: 'resolved',
        response: responseText.trim(),
        respondedBy: user.name,
        respondedAt: new Date().toISOString()
      });
      setResponseText('');
      setRespondingTo(null);
      onUpdate();
    } catch (error) {
      console.error('Error responding to suggestion:', error);
    }
  };

  const handleUpvote = async (id: string) => {
    try {
      await upvoteSuggestion(id, user.uid);
      onUpdate();
    } catch (error) {
      console.error('Error upvoting suggestion:', error);
    }
  };

  // Analytics
  const stats = {
    total: deptSuggestions.length,
    pending: deptSuggestions.filter(s => s.status === 'pending').length,
    reviewed: deptSuggestions.filter(s => s.status === 'reviewed').length,
    resolved: deptSuggestions.filter(s => s.status === 'resolved').length,
  };

  const yearStats = {
    'I': deptSuggestions.filter(s => s.year === 'I').length,
    'II': deptSuggestions.filter(s => s.year === 'II').length,
    'III': deptSuggestions.filter(s => s.year === 'III').length,
  };

  const resolutionRate = stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0;

  const categoryIcons = CATEGORY_ICONS;
  const statusColors = STATUS_COLORS;

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-indigo-50 to-blue-50 py-6 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-xl p-6 mb-6 border border-purple-100">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                <span className="w-10 h-10 bg-gradient-to-br from-purple-400 to-indigo-500 rounded-xl flex items-center justify-center text-white">
                  🏛️
                </span>
                {user.department}
              </h1>
              <p className="text-gray-500 mt-1">Department Dashboard</p>
            </div>
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transition-all"
            >
              📊 {showAnalytics ? 'Hide' : 'Show'} Analytics
            </button>
          </div>
        </div>

        {/* Analytics */}
        {showAnalytics && (
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-xl p-6 mb-6 border border-purple-100">
            <h2 className="text-lg font-bold text-gray-800 mb-4">📊 Department Analytics</h2>
            
            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-gradient-to-br from-purple-100 to-indigo-100 p-4 rounded-2xl">
                <div className="text-3xl font-bold text-purple-700">{stats.total}</div>
                <div className="text-sm text-purple-600">Total</div>
              </div>
              <div className="bg-gradient-to-br from-yellow-100 to-amber-100 p-4 rounded-2xl">
                <div className="text-3xl font-bold text-yellow-700">{stats.pending}</div>
                <div className="text-sm text-yellow-600">Pending</div>
              </div>
              <div className="bg-gradient-to-br from-blue-100 to-cyan-100 p-4 rounded-2xl">
                <div className="text-3xl font-bold text-blue-700">{stats.reviewed}</div>
                <div className="text-sm text-blue-600">Reviewed</div>
              </div>
              <div className="bg-gradient-to-br from-green-100 to-emerald-100 p-4 rounded-2xl">
                <div className="text-3xl font-bold text-green-700">{stats.resolved}</div>
                <div className="text-sm text-green-600">Resolved</div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Resolution Rate */}
              <div className="bg-gray-50 rounded-2xl p-6">
                <h3 className="font-medium text-gray-700 mb-4 text-center">Resolution Rate</h3>
                <div className="relative w-40 h-40 mx-auto">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="80" cy="80" r="70" fill="none" stroke="#e5e7eb" strokeWidth="12" />
                    <circle
                      cx="80" cy="80" r="70"
                      fill="none"
                      stroke="url(#deptGaugeGradient)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${resolutionRate * 4.4} 440`}
                    />
                    <defs>
                      <linearGradient id="deptGaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#8b5cf6" />
                        <stop offset="100%" stopColor="#10b981" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-bold text-gray-800">{resolutionRate}%</span>
                    <span className="text-sm text-gray-500">Resolved</span>
                  </div>
                </div>
              </div>

              {/* Year Distribution */}
              <div className="bg-gray-50 rounded-2xl p-6">
                <h3 className="font-medium text-gray-700 mb-4">Year-wise Distribution</h3>
                <div className="space-y-3">
                  {YEARS.map(year => (
                    <div key={year}>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Year {year}</span>
                        <span className="font-medium">{yearStats[year]}</span>
                      </div>
                      <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-purple-400 to-indigo-500 rounded-full transition-all"
                          style={{ width: `${stats.total > 0 ? (yearStats[year] / stats.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 bg-white/80 backdrop-blur rounded-2xl p-2 shadow-lg">
          <button
            onClick={() => setActiveTab('private')}
            className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'private'
                ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg'
                : 'text-gray-600 hover:bg-purple-50'
            }`}
          >
            <span>🔒</span>
            <span>Private ({deptSuggestions.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('public')}
            className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'public'
                ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg'
                : 'text-gray-600 hover:bg-purple-50'
            }`}
          >
            <span>🌐</span>
            <span>Public ({publicSuggestions.length})</span>
          </button>
        </div>

        {/* Private Tab - Department Suggestions */}
        {activeTab === 'private' && (
          <>
            {/* Filters & View Controls */}
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg p-4 mb-6 border border-purple-100 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setViewMode('individual')}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                      viewMode === 'individual'
                        ? 'bg-purple-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-purple-50'
                    }`}
                  >
                    <span>📄</span> Individual View ({filteredDept.length})
                  </button>
                  <button
                    onClick={() => setViewMode('grouped')}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                      viewMode === 'grouped'
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-purple-50'
                    }`}
                  >
                    <span>🧩</span> Grouped Clusters ({groupedDeptSuggestions.length})
                  </button>
                </div>
              </div>

              <div className="flex gap-3">
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value as Year | 'all')}
                  className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                >
                  <option value="all">All Years</option>
                  {YEARS.map(y => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as Status | 'all')}
                  className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                >
                  <option value="all">All Status</option>
                  <option value="pending">⏳ Pending</option>
                  <option value="reviewed">👀 Reviewed</option>
                  <option value="resolved">✅ Resolved</option>
                </select>
              </div>
            </div>

            {/* Suggestions List */}
            <div className="space-y-4">
              {filteredDept.length === 0 ? (
                <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-12 text-center shadow-xl">
                  <div className="text-6xl mb-4">🔒</div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">No Department Suggestions</h3>
                  <p className="text-gray-500">No private suggestions for your department yet</p>
                </div>
              ) : viewMode === 'grouped' ? (
                /* GROUPED VIEW FOR DEPARTMENT SUGGESTIONS */
                groupedDeptSuggestions.map(cluster => (
                  <div key={cluster.id} className="bg-white/90 backdrop-blur-xl rounded-2xl p-5 shadow-lg border-2 border-purple-200 hover:border-purple-300 transition-all">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className="text-xs px-3 py-1 bg-purple-600 text-white rounded-full font-bold">
                            🧩 {cluster.count} Similar {cluster.count === 1 ? 'Suggestion' : 'Suggestions'}
                          </span>
                          {cluster.category && (
                            <span className="text-xs px-2.5 py-1 bg-indigo-100 text-indigo-700 rounded-full font-semibold capitalize">
                              Year {cluster.category}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 mb-1">{cluster.title}</h3>
                        <p className="text-xs text-gray-500 mb-3">Latest activity: {cluster.latestDate}</p>

                        <button
                          onClick={() => toggleGroupExpand(cluster.id)}
                          className="text-xs font-semibold text-purple-700 hover:text-purple-900 flex items-center gap-1 mb-3"
                        >
                          {expandedGroups[cluster.id] ? '▼ Hide Group Items' : `▶ View All ${cluster.count} Department Suggestions`}
                        </button>

                        {expandedGroups[cluster.id] && (
                          <div className="space-y-3 my-3 p-3 bg-purple-50/50 rounded-xl border border-purple-100">
                            {cluster.items.map((s, idx) => (
                              <div key={s.id} className="p-3 bg-white rounded-xl shadow-sm border border-purple-100">
                                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                  <span className="font-semibold text-gray-700">#{idx + 1} {s.isAnonymous ? 'Anonymous' : s.submitterName} (Year {s.year})</span>
                                  <span>🕒 {formatTimestamp(s.date, s.createdAt)}</span>
                                </div>
                                <p className="text-sm text-gray-800 mb-2">{s.text}</p>
                                {s.response && (
                                  <div className="p-2 bg-green-50 rounded-lg text-xs text-green-800 border border-green-200">
                                    <span className="font-semibold">Response:</span> {s.response}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {respondingToGroup === cluster.id && (
                          <div className="mt-4 p-4 bg-purple-50 rounded-xl border border-purple-200 space-y-3">
                            <h4 className="font-semibold text-purple-900 text-sm">📢 Batch Response to All {cluster.count} Department Suggestions</h4>
                            <textarea
                              value={groupResponseText}
                              onChange={(e) => setGroupResponseText(e.target.value)}
                              placeholder="Write a response for all suggestions in this cluster..."
                              className="w-full p-3 bg-white border border-purple-200 rounded-xl resize-none h-24 focus:ring-2 focus:ring-purple-500 text-sm"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs text-gray-700">
                                <span>Set Status:</span>
                                <select
                                  value={groupTargetStatus}
                                  onChange={(e) => setGroupTargetStatus(e.target.value as Status)}
                                  className="px-2 py-1 bg-white border border-purple-200 rounded-lg text-xs"
                                >
                                  <option value="reviewed">Reviewed</option>
                                  <option value="resolved">Resolved</option>
                                </select>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleBatchDeptResponse(cluster)}
                                  className="px-4 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold rounded-lg text-xs shadow hover:from-purple-700 hover:to-indigo-700"
                                >
                                  Apply Response to All ({cluster.count})
                                </button>
                                <button
                                  onClick={() => { setRespondingToGroup(null); setGroupResponseText(''); }}
                                  className="px-3 py-1.5 bg-gray-200 text-gray-700 font-semibold rounded-lg text-xs hover:bg-gray-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2">
                        <button
                          onClick={() => { setRespondingToGroup(cluster.id); setGroupResponseText(''); }}
                          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-semibold text-sm shadow hover:opacity-90 flex items-center gap-1"
                        >
                          <span>📢</span> Batch Reply ({cluster.count})
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                /* INDIVIDUAL VIEW FOR DEPARTMENT SUGGESTIONS */
                filteredDept.map(s => (
                  <div key={s.id} className="bg-white/80 backdrop-blur-xl rounded-2xl p-5 shadow-lg border border-purple-100 hover:shadow-xl transition-all">
                    <div className="flex items-start gap-4">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-3">
                          <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-lg text-sm font-medium">
                            Year {s.year}
                          </span>
                          <span className={`text-xs px-2 py-1 rounded-full border ${statusColors[s.status]}`}>
                            {s.status === 'pending' && '⏳'}
                            {s.status === 'reviewed' && '👀'}
                            {s.status === 'resolved' && '✅'}
                            {' '}{s.status}
                          </span>
                        </div>
                        <p className="text-gray-800 mb-3">{s.text}</p>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                          <span>{s.isAnonymous ? '👤 Anonymous' : `👤 ${s.submitterName}`}</span>
                          <span>🕒 {formatTimestamp(s.date, s.createdAt)}</span>
                        </div>

                        {s.response && (
                          <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-green-600">✅</span>
                              <span className="font-medium text-green-700">Response by {s.respondedBy}</span>
                            </div>
                            <p className="text-green-800">{s.response}</p>
                          </div>
                        )}

                        {respondingTo === s.id && (
                          <div className="mt-4 p-4 bg-purple-50 rounded-xl border border-purple-200">
                            <textarea
                              value={responseText}
                              onChange={(e) => setResponseText(e.target.value)}
                              placeholder="Write your response..."
                              className="w-full p-3 bg-white border border-purple-200 rounded-xl resize-none h-24 focus:ring-2 focus:ring-purple-500"
                            />
                            <div className="flex gap-2 mt-2">
                              <button
                                onClick={() => handleResponse(s.id)}
                                className="px-4 py-2 bg-green-500 text-white rounded-xl font-medium hover:bg-green-600"
                              >
                                Send Response
                              </button>
                              <button
                                onClick={() => { setRespondingTo(null); setResponseText(''); }}
                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-300"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2">
                        <select
                          value={s.status}
                          onChange={(e) => handleStatusChange(s.id, e.target.value as Status)}
                          className="px-3 py-2 bg-gray-100 border border-gray-200 rounded-xl text-sm font-medium"
                        >
                          <option value="pending">⏳ Pending</option>
                          <option value="reviewed">👀 Reviewed</option>
                          <option value="resolved">✅ Resolved</option>
                        </select>
                        {!s.response && (
                          <button
                            onClick={() => setRespondingTo(s.id)}
                            className="px-3 py-2 bg-purple-100 text-purple-700 rounded-xl text-sm font-medium hover:bg-purple-200"
                          >
                            💬 Reply
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* Public Tab - View & Vote */}
        {activeTab === 'public' && (
          <div className="space-y-4">
            {publicSuggestions.length === 0 ? (
              <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-12 text-center shadow-xl">
                <div className="text-6xl mb-4">📭</div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">No Public Suggestions</h3>
                <p className="text-gray-500">No public suggestions available yet</p>
              </div>
            ) : (
              publicSuggestions.map(s => (
                <div key={s.id} className="bg-white/80 backdrop-blur-xl rounded-2xl p-5 shadow-lg border border-purple-100 hover:shadow-xl transition-all">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">{categoryIcons[s.category]}</span>
                        <span className="text-sm font-medium text-gray-600 capitalize">{s.category}</span>
                        <span className={`text-xs px-2 py-1 rounded-full ${statusColors[s.status]}`}>
                          {s.status}
                        </span>
                      </div>
                      <p className="text-gray-800 mb-2">{s.text}</p>
                      <div className="flex items-center gap-3 text-sm text-gray-500">
                        <span>{s.isAnonymous ? '👤 Anonymous' : `👤 ${s.submitterName}`}</span>
                        <span>🕒 {formatTimestamp(s.date, s.createdAt)}</span>
                      </div>
                      {s.response && (
                        <div className="mt-3 p-3 bg-green-50 rounded-xl border border-green-200">
                          <div className="text-xs font-medium text-green-700 mb-1">Admin Response:</div>
                          <p className="text-sm text-green-800">{s.response}</p>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleUpvote(s.id)}
                      disabled={s.upvotedBy.includes(user.uid)}
                      className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                        s.upvotedBy.includes(user.uid)
                          ? 'bg-purple-100 text-purple-600'
                          : 'bg-gray-100 hover:bg-purple-100 text-gray-600 hover:text-purple-600'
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
        )}
      </div>
    </div>
  );
};

export default DepartmentDashboard;
