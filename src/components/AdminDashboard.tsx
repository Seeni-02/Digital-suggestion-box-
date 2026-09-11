import React, { useState, useEffect, useMemo } from 'react';
import { Suggestion, Category, Status, User, PrivateComplaint, ItemGroup } from '../types';
import { updateSuggestion, deleteSuggestion, updatePrivateComplaint, deletePrivateComplaint } from '../utils/storage';
import { supabase } from '../config/supabaseClient';
import { formatTimestamp, groupSimilarItems } from '../utils/similarity';
import { CATEGORY_ICONS, STATUS_COLORS } from '../utils/constants';

interface AdminDashboardProps {
  user: User;
  suggestions: Suggestion[];
  privateComplaints: PrivateComplaint[];
  onUpdate: () => void;
  readOnly?: boolean;
}

type Tab = 'public' | 'private' | 'analytics';
type ViewMode = 'individual' | 'grouped';

const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  user, 
  suggestions, 
  privateComplaints,
  onUpdate, 
  readOnly = false 
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('public');
  const [viewMode, setViewMode] = useState<ViewMode>('individual');
  const [filterCategory, setFilterCategory] = useState<Category | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<Status | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [respondingToPrivate, setRespondingToPrivate] = useState<string | null>(null);
  const [privateResponseText, setPrivateResponseText] = useState('');

  // Grouped batch response states
  const [respondingToGroup, setRespondingToGroup] = useState<string | null>(null);
  const [groupResponseText, setGroupResponseText] = useState('');
  const [groupTargetStatus, setGroupTargetStatus] = useState<Status>('reviewed');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Realtime notification bell for urgent private complaints
  const [newComplaintCount, setNewComplaintCount] = useState(0);

  useEffect(() => {
    const channel = supabase
      .channel('admin-urgent-complaints')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'private_complaints',
          filter: `college_id=eq.${user.collegeId}`
        },
        () => {
          setNewComplaintCount(prev => prev + 1);
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user.collegeId, onUpdate]);

  // Filter public suggestions (only academic general, infrastructure, canteen, transport)
  const publicSuggestions = useMemo(() => {
    return suggestions.filter(s => s.academicType !== 'department');
  }, [suggestions]);

  // Filter public suggestions based on user filters
  const filteredSuggestions = useMemo(() => {
    return publicSuggestions.filter(s => {
      if (filterCategory !== 'all' && s.category !== filterCategory) return false;
      if (filterStatus !== 'all' && s.status !== filterStatus) return false;
      if (searchTerm && !s.text.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [publicSuggestions, filterCategory, filterStatus, searchTerm]);

  // Smart grouped suggestions with memoization
  const groupedSuggestions = useMemo(() => {
    return groupSimilarItems(
      filteredSuggestions,
      s => s.text,
      s => s.category
    );
  }, [filteredSuggestions]);

  // Filter private complaints by status with memoization
  const filteredPrivateComplaints = useMemo(() => {
    return privateComplaints.filter(c => {
      if (filterStatus !== 'all' && c.status !== filterStatus) return false;
      if (searchTerm && !c.text.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [privateComplaints, filterStatus, searchTerm]);

  // Smart grouped private complaints with memoization
  const groupedPrivateComplaints = useMemo(() => {
    return groupSimilarItems(
      filteredPrivateComplaints,
      c => c.text,
      c => c.type
    );
  }, [filteredPrivateComplaints]);

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleBatchSuggestionResponse = async (cluster: ItemGroup<Suggestion>) => {
    if (readOnly || !groupResponseText.trim()) return;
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
      console.error('Error batch responding to suggestions:', error);
    }
  };

  const handleBatchPrivateResponse = async (cluster: ItemGroup<PrivateComplaint>) => {
    if (readOnly || !groupResponseText.trim()) return;
    try {
      await Promise.all(
        cluster.items.map(item =>
          updatePrivateComplaint(item.id, {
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
      console.error('Error batch responding to private complaints:', error);
    }
  };

  // Stats for public suggestions
  const publicStats = {
    total: publicSuggestions.length,
    pending: publicSuggestions.filter(s => s.status === 'pending').length,
    reviewed: publicSuggestions.filter(s => s.status === 'reviewed').length,
    resolved: publicSuggestions.filter(s => s.status === 'resolved').length,
  };

  // Stats for private complaints
  const privateStats = {
    total: privateComplaints.length,
    pending: privateComplaints.filter(c => c.status === 'pending').length,
    reviewed: privateComplaints.filter(c => c.status === 'reviewed').length,
    resolved: privateComplaints.filter(c => c.status === 'resolved').length,
    ragging: privateComplaints.filter(c => c.type === 'ragging').length,
    abuse: privateComplaints.filter(c => c.type === 'abuse').length,
  };

  // Category stats for public suggestions
  const categoryStats: Record<Category, number> = {
    academic: publicSuggestions.filter(s => s.category === 'academic').length,
    infrastructure: publicSuggestions.filter(s => s.category === 'infrastructure').length,
    canteen: publicSuggestions.filter(s => s.category === 'canteen').length,
    transport: publicSuggestions.filter(s => s.category === 'transport').length,
  };

  const handleStatusChange = async (id: string, status: Status) => {
    if (readOnly) return;
    try {
      await updateSuggestion(id, { status });
      onUpdate();
    } catch (error) {
      console.error('Error updating suggestion status:', error);
    }
  };

  const handleResponse = async (id: string) => {
    if (readOnly || !responseText.trim()) return;
    try {
      await updateSuggestion(id, {
        status: 'resolved',
        response: responseText.trim(),
        respondedBy: user.name,
        respondedAt: new Date().toISOString()
      });
      setRespondingTo(null);
      setResponseText('');
      onUpdate();
    } catch (error) {
      console.error('Error responding to suggestion:', error);
    }
  };

  const handlePrivateStatusChange = async (id: string, status: Status) => {
    if (readOnly) return;
    try {
      await updatePrivateComplaint(id, { status });
      onUpdate();
    } catch (error) {
      console.error('Error updating private complaint status:', error);
    }
  };

  const handlePrivateResponse = async (id: string) => {
    if (readOnly || !privateResponseText.trim()) return;
    try {
      await updatePrivateComplaint(id, {
        status: 'resolved',
        response: privateResponseText.trim(),
        respondedBy: user.name,
        respondedAt: new Date().toISOString()
      });
      setRespondingToPrivate(null);
      setPrivateResponseText('');
      onUpdate();
    } catch (error) {
      console.error('Error responding to private complaint:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (readOnly) return;
    if (confirm('Are you sure you want to delete this suggestion?')) {
      try {
        await deleteSuggestion(id);
        onUpdate();
      } catch (error) {
        console.error('Error deleting suggestion:', error);
      }
    }
  };

  const handlePrivateDelete = async (id: string) => {
    if (readOnly) return;
    if (confirm('Are you sure you want to delete this complaint?')) {
      try {
        await deletePrivateComplaint(id);
        onUpdate();
      } catch (error) {
        console.error('Error deleting private complaint:', error);
      }
    }
  };

  const statusColors = STATUS_COLORS;
  const categoryIcons = CATEGORY_ICONS;

  // Calculate resolution rate
  const overallResolutionRate = publicStats.total > 0 
    ? Math.round((publicStats.resolved / publicStats.total) * 100) 
    : 0;

  const privateResolutionRate = privateStats.total > 0
    ? Math.round((privateStats.resolved / privateStats.total) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 py-6 px-4">
      <div className="max-w-6xl mx-auto">
        
        {readOnly && (
          <div className="mb-4 p-4 bg-blue-100 border border-blue-300 rounded-2xl flex items-center gap-3">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-blue-800">You are viewing the admin dashboard in <strong>read-only mode</strong>. You can see suggestion statuses and responses.</p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 bg-white/80 backdrop-blur rounded-2xl p-2 shadow-lg">
          {[
            { id: 'public', label: 'Public Suggestions', icon: '🌐', count: publicSuggestions.length },
            { id: 'private', label: 'Private Complaints', icon: '🔒', count: privateComplaints.length, hidden: readOnly },
            { id: 'analytics', label: 'Analytics', icon: '📊' }
          ].filter(tab => !tab.hidden).map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as Tab);
                if (tab.id === 'private') {
                  setNewComplaintCount(0);
                  onUpdate(); // Force a fresh fetch when switching to private tab
                }
              }}
              className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg'
                  : 'text-gray-600 hover:bg-indigo-50'
              }`}
            >
              <span>{tab.icon}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {tab.id === 'private' && newComplaintCount > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-red-500 text-white font-bold animate-pulse">
                  +{newComplaintCount} new
                </span>
              )}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  activeTab === tab.id ? 'bg-white/20' : 'bg-indigo-100'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Public Suggestions Tab */}
        {activeTab === 'public' && (
          <>
            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-indigo-100">
                <div className="text-3xl font-bold text-indigo-600">{publicStats.total}</div>
                <div className="text-sm text-gray-600">Total</div>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-yellow-100">
                <div className="text-3xl font-bold text-yellow-600">{publicStats.pending}</div>
                <div className="text-sm text-gray-600">Pending</div>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-blue-100">
                <div className="text-3xl font-bold text-blue-600">{publicStats.reviewed}</div>
                <div className="text-sm text-gray-600">Reviewed</div>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-green-100">
                <div className="text-3xl font-bold text-green-600">{publicStats.resolved}</div>
                <div className="text-sm text-gray-600">Resolved</div>
              </div>
            </div>

            {/* Filters & View Mode Control */}
            <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg mb-6 border border-indigo-100 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setViewMode('individual')}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                      viewMode === 'individual'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-indigo-50'
                    }`}
                  >
                    <span>📄</span> Individual View ({filteredSuggestions.length})
                  </button>
                  <button
                    onClick={() => setViewMode('grouped')}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                      viewMode === 'grouped'
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-indigo-50'
                    }`}
                  >
                    <span>🧩</span> Grouped Clusters ({groupedSuggestions.length})
                  </button>
                </div>
                <span className="text-xs text-gray-500 bg-indigo-50 px-3 py-1.5 rounded-full border border-indigo-100 font-medium">
                  {viewMode === 'grouped' ? 'Smart Similarity Clustering Active (>= 30% Token Match)' : 'Viewing Raw Submissions'}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Search suggestions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="flex-1 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value as Category | 'all')}
                  className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All Categories</option>
                  <option value="academic">Academic</option>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="canteen">Canteen</option>
                  <option value="transport">Transport</option>
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as Status | 'all')}
                  className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {/* Suggestions List / Grouped View */}
            <div className="space-y-4">
              {filteredSuggestions.length === 0 ? (
                <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-12 text-center">
                  <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-4xl">📭</span>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">No suggestions found</h3>
                  <p className="text-gray-500">Try adjusting your filters</p>
                </div>
              ) : viewMode === 'grouped' ? (
                /* GROUPED CLUSTER VIEW FOR PUBLIC SUGGESTIONS */
                groupedSuggestions.map(cluster => (
                  <div key={cluster.id} className="bg-white/90 backdrop-blur rounded-2xl shadow-lg p-5 border-2 border-purple-200 hover:border-purple-300 transition-all">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className="text-xs px-3 py-1 bg-purple-600 text-white rounded-full font-bold">
                            🧩 {cluster.count} Similar {cluster.count === 1 ? 'Suggestion' : 'Suggestions'}
                          </span>
                          {cluster.category && (
                            <span className="text-xs px-2.5 py-1 bg-indigo-100 text-indigo-700 rounded-full font-semibold capitalize">
                              {cluster.category}
                            </span>
                          )}
                          <span className="text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full">
                            Pending: {cluster.statusSummary.pending} | Reviewed: {cluster.statusSummary.reviewed} | Resolved: {cluster.statusSummary.resolved}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 mb-1">{cluster.title}</h3>
                        <p className="text-xs text-gray-500 mb-3">Latest submission: {cluster.latestDate}</p>

                        {/* Expand items toggle */}
                        <button
                          onClick={() => toggleGroupExpand(cluster.id)}
                          className="text-xs font-semibold text-purple-700 hover:text-purple-900 flex items-center gap-1 mb-3"
                        >
                          {expandedGroups[cluster.id] ? '▼ Hide Group Items' : `▶ View All ${cluster.count} Group Items`}
                        </button>

                        {/* Group Member Suggestions List */}
                        {expandedGroups[cluster.id] && (
                          <div className="space-y-3 my-3 p-3 bg-purple-50/50 rounded-xl border border-purple-100">
                            {cluster.items.map((sug, idx) => (
                              <div key={sug.id} className="p-3 bg-white rounded-xl shadow-sm border border-purple-100">
                                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                  <span className="font-semibold text-gray-700">#{idx + 1} {sug.submitterName}</span>
                                  <span>🕒 {formatTimestamp(sug.date, sug.createdAt)}</span>
                                </div>
                                <p className="text-sm text-gray-800 mb-2">{sug.text}</p>
                                {sug.response && (
                                  <div className="p-2 bg-green-50 rounded-lg text-xs text-green-800 border border-green-200">
                                    <span className="font-semibold">Response:</span> {sug.response}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Batch Response Form for Group */}
                        {respondingToGroup === cluster.id && !readOnly && (
                          <div className="mt-4 p-4 bg-purple-50 rounded-xl border border-purple-200 space-y-3">
                            <h4 className="font-semibold text-purple-900 text-sm flex items-center gap-2">
                              <span>📢</span> Batch Response to All {cluster.count} Suggestions in this Cluster
                            </h4>
                            <textarea
                              value={groupResponseText}
                              onChange={(e) => setGroupResponseText(e.target.value)}
                              placeholder="Write a unified response for all suggestions in this group..."
                              className="w-full p-3 bg-white border border-purple-200 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm h-24"
                            />
                            <div className="flex items-center gap-3 flex-wrap">
                              <label className="text-xs font-semibold text-gray-700">Set Status For All:</label>
                              <select
                                value={groupTargetStatus}
                                onChange={(e) => setGroupTargetStatus(e.target.value as Status)}
                                className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold"
                              >
                                <option value="reviewed">Reviewed</option>
                                <option value="resolved">Resolved</option>
                                <option value="pending">Keep Pending</option>
                              </select>
                              <div className="flex gap-2 ml-auto">
                                <button
                                  onClick={() => handleBatchSuggestionResponse(cluster)}
                                  className="px-4 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold rounded-lg text-xs shadow hover:from-purple-700 hover:to-indigo-700"
                                >
                                  Apply Batch Response ({cluster.count})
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

                      {/* Group Action Buttons */}
                      {!readOnly && (
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => {
                              setRespondingToGroup(cluster.id);
                              setGroupResponseText('');
                              setGroupTargetStatus('reviewed');
                            }}
                            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-semibold text-sm shadow hover:opacity-90 flex items-center gap-1"
                          >
                            <span>📢</span> Batch Respond ({cluster.count})
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                /* INDIVIDUAL VIEW FOR PUBLIC SUGGESTIONS */
                filteredSuggestions.map(suggestion => (
                  <div key={suggestion.id} className="bg-white/80 backdrop-blur rounded-2xl shadow-lg p-5 border border-indigo-100">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className="text-lg">{categoryIcons[suggestion.category]}</span>
                          <span className="text-sm font-medium text-gray-600 capitalize">{suggestion.category}</span>
                          <span className={`text-xs px-2 py-1 rounded-full border ${statusColors[suggestion.status]}`}>
                            {suggestion.status}
                          </span>
                          <span className="text-xs px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full">
                            👍 {suggestion.upvotes}
                          </span>
                        </div>
                        <p className="text-gray-800 mb-3">{suggestion.text}</p>
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>{suggestion.submitterName}</span>
                          <span>•</span>
                          <span>🕒 {formatTimestamp(suggestion.date, suggestion.createdAt)}</span>
                        </div>

                        {/* Response display */}
                        {suggestion.response && (
                          <div className="mt-3 p-3 bg-green-50 rounded-xl border border-green-200">
                            <p className="text-sm font-medium text-green-700 mb-1">Response:</p>
                            <p className="text-sm text-green-800">{suggestion.response}</p>
                            <p className="text-xs text-green-600 mt-1">— {suggestion.respondedBy}</p>
                          </div>
                        )}

                        {/* Response form */}
                        {respondingTo === suggestion.id && !readOnly && (
                          <div className="mt-3 space-y-2">
                            <textarea
                              value={responseText}
                              onChange={(e) => setResponseText(e.target.value)}
                              placeholder="Write your response..."
                              className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 resize-none h-24"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleResponse(suggestion.id)}
                                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                              >
                                Send Response
                              </button>
                              <button
                                onClick={() => { setRespondingTo(null); setResponseText(''); }}
                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action buttons */}
                      {!readOnly && (
                        <div className="flex flex-col gap-2">
                          <select
                            value={suggestion.status}
                            onChange={(e) => handleStatusChange(suggestion.id, e.target.value as Status)}
                            className={`px-3 py-2 rounded-lg border text-sm font-medium ${statusColors[suggestion.status]}`}
                          >
                            <option value="pending">Pending</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="resolved">Resolved</option>
                          </select>
                          <button
                            onClick={() => setRespondingTo(suggestion.id)}
                            className="px-3 py-2 bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200 text-sm"
                          >
                            💬 Respond
                          </button>
                          <button
                            onClick={() => handleDelete(suggestion.id)}
                            className="px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 text-sm"
                          >
                            🗑️ Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* Private Complaints Tab */}
        {activeTab === 'private' && !readOnly && (
          <>
          {/* Private Complaints: Confidential Header + Refresh */}
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3">
              <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-red-800">Confidential Section</h3>
                <p className="text-sm text-red-700">These are private complaints about ragging and abuse. Handle with utmost confidentiality and take immediate action.</p>
              </div>
              {/* Manual Refresh Button */}
              <button
                onClick={() => onUpdate()}
                title="Refresh complaints from database"
                className="flex items-center gap-1.5 px-3 py-2 bg-red-100 hover:bg-red-200 text-red-700 font-semibold text-sm rounded-xl transition-all flex-shrink-0"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>

            {/* Private Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-red-100">
                <div className="text-3xl font-bold text-red-600">{privateStats.total}</div>
                <div className="text-sm text-gray-600">Total</div>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-yellow-100">
                <div className="text-3xl font-bold text-yellow-600">{privateStats.pending}</div>
                <div className="text-sm text-gray-600">Pending</div>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-red-100">
                <div className="text-3xl font-bold text-red-600">{privateStats.ragging}</div>
                <div className="text-sm text-gray-600">Ragging</div>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg border border-orange-100">
                <div className="text-3xl font-bold text-orange-600">{privateStats.abuse}</div>
                <div className="text-sm text-gray-600">Abuse</div>
              </div>
            </div>

            {/* Status Filter & View Mode */}
            <div className="bg-white/80 backdrop-blur rounded-2xl p-4 shadow-lg mb-6 border border-red-100 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setViewMode('individual')}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                      viewMode === 'individual'
                        ? 'bg-red-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-red-50'
                    }`}
                  >
                    <span>📄</span> Individual View ({filteredPrivateComplaints.length})
                  </button>
                  <button
                    onClick={() => setViewMode('grouped')}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                      viewMode === 'grouped'
                        ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-red-50'
                    }`}
                  >
                    <span>🧩</span> Grouped Clusters ({groupedPrivateComplaints.length})
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Search complaints..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="flex-1 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500"
                />
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as Status | 'all')}
                  className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {/* Private Complaints List */}
            <div className="space-y-4">
              {filteredPrivateComplaints.length === 0 ? (
                <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-12 text-center">
                  <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-4xl">✅</span>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">No private complaints</h3>
                  <p className="text-gray-500">That's great news!</p>
                </div>
              ) : viewMode === 'grouped' ? (
                /* GROUPED CLUSTER VIEW FOR PRIVATE COMPLAINTS */
                groupedPrivateComplaints.map(cluster => (
                  <div key={cluster.id} className="bg-white/90 backdrop-blur rounded-2xl shadow-lg p-5 border-2 border-red-300 hover:border-red-400 transition-all">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className="text-xs px-3 py-1 bg-red-600 text-white rounded-full font-bold">
                            🧩 {cluster.count} Similar {cluster.count === 1 ? 'Complaint' : 'Complaints'}
                          </span>
                          {cluster.category && (
                            <span className="text-xs px-2.5 py-1 bg-red-100 text-red-700 rounded-full font-semibold uppercase">
                              {cluster.category}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 mb-1">{cluster.title}</h3>
                        <p className="text-xs text-gray-500 mb-3">Latest activity: {cluster.latestDate}</p>

                        <button
                          onClick={() => toggleGroupExpand(cluster.id)}
                          className="text-xs font-semibold text-red-700 hover:text-red-900 flex items-center gap-1 mb-3"
                        >
                          {expandedGroups[cluster.id] ? '▼ Hide Group Items' : `▶ View All ${cluster.count} Student Complaints`}
                        </button>

                        {expandedGroups[cluster.id] && (
                          <div className="space-y-3 my-3 p-3 bg-red-50/50 rounded-xl border border-red-100">
                            {cluster.items.map((comp, idx) => (
                              <div key={comp.id} className="p-3 bg-white rounded-xl shadow-sm border border-red-100">
                                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                  <span className="font-semibold text-gray-700">#{idx + 1} {comp.studentName} ({comp.department})</span>
                                  <span>🕒 {formatTimestamp(comp.date, comp.createdAt)}</span>
                                </div>
                                <p className="text-sm text-gray-800 mb-2">{comp.text}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {respondingToGroup === cluster.id && (
                          <div className="mt-4 p-4 bg-red-50 rounded-xl border border-red-200 space-y-3">
                            <h4 className="font-semibold text-red-900 text-sm">📢 Batch Response to All {cluster.count} Complaints</h4>
                            <textarea
                              value={groupResponseText}
                              onChange={(e) => setGroupResponseText(e.target.value)}
                              placeholder="Write an official response for all complaints in this group..."
                              className="w-full p-3 bg-white border border-red-200 rounded-xl focus:ring-2 focus:ring-red-500 text-sm h-24"
                            />
                            <div className="flex items-center gap-3 flex-wrap">
                              <label className="text-xs font-semibold text-gray-700">Set Status For All:</label>
                              <select
                                value={groupTargetStatus}
                                onChange={(e) => setGroupTargetStatus(e.target.value as Status)}
                                className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold"
                              >
                                <option value="reviewed">Reviewed</option>
                                <option value="resolved">Resolved</option>
                                <option value="pending">Keep Pending</option>
                              </select>
                              <div className="flex gap-2 ml-auto">
                                <button
                                  onClick={() => handleBatchPrivateResponse(cluster)}
                                  className="px-4 py-1.5 bg-red-600 text-white font-semibold rounded-lg text-xs shadow hover:bg-red-700"
                                >
                                  Apply Batch Response ({cluster.count})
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
                          onClick={() => {
                            setRespondingToGroup(cluster.id);
                            setGroupResponseText('');
                            setGroupTargetStatus('reviewed');
                          }}
                          className="px-4 py-2 bg-red-600 text-white rounded-xl font-semibold text-sm shadow hover:bg-red-700 flex items-center gap-1"
                        >
                          <span>📢</span> Batch Respond ({cluster.count})
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                /* INDIVIDUAL VIEW FOR PRIVATE COMPLAINTS */
                filteredPrivateComplaints.map(complaint => (
                  <div key={complaint.id} className={`bg-white/80 backdrop-blur rounded-2xl shadow-lg p-5 border-2 ${
                    complaint.type === 'ragging' ? 'border-red-300' : 'border-orange-300'
                  }`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        {/* Type Badge */}
                        <div className="flex items-center gap-2 mb-3">
                          <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            complaint.type === 'ragging' 
                              ? 'bg-red-100 text-red-700' 
                              : 'bg-orange-100 text-orange-700'
                          }`}>
                            {complaint.type === 'ragging' ? '🚫 RAGGING' : '⚠️ ABUSE'}
                          </span>
                          <span className={`text-xs px-2 py-1 rounded-full border ${statusColors[complaint.status]}`}>
                            {complaint.status}
                          </span>
                          <span className="text-xs text-gray-500">🕒 {formatTimestamp(complaint.date, complaint.createdAt)}</span>
                        </div>

                        {/* Student Details */}
                        <div className="bg-gray-50 rounded-xl p-3 mb-3">
                          <h4 className="text-sm font-semibold text-gray-700 mb-2">Student Details:</h4>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div><span className="text-gray-500">Name:</span> <span className="font-medium">{complaint.studentName}</span></div>
                            <div><span className="text-gray-500">Reg No:</span> <span className="font-medium">{complaint.registerNumber}</span></div>
                            <div><span className="text-gray-500">Class:</span> <span className="font-medium">{complaint.class}</span></div>
                            <div><span className="text-gray-500">Dept:</span> <span className="font-medium">{complaint.department}</span></div>
                            <div><span className="text-gray-500">Mobile:</span> <span className="font-medium">{complaint.mobileNumber}</span></div>
                            <div><span className="text-gray-500">Email:</span> <span className="font-medium">{complaint.email}</span></div>
                          </div>
                        </div>

                        {/* Complaint Text */}
                        <div className="bg-red-50 rounded-xl p-3 mb-3">
                          <h4 className="text-sm font-semibold text-red-700 mb-1">Complaint:</h4>
                          <p className="text-gray-800">{complaint.text}</p>
                        </div>

                        {/* Response */}
                        {complaint.response && (
                          <div className="bg-green-50 rounded-xl p-3 border border-green-200">
                            <p className="text-sm font-medium text-green-700 mb-1">Admin Response:</p>
                            <p className="text-sm text-green-800">{complaint.response}</p>
                            <p className="text-xs text-green-600 mt-1">— {complaint.respondedBy}</p>
                          </div>
                        )}

                        {/* Response Form */}
                        {respondingToPrivate === complaint.id && (
                          <div className="mt-3 space-y-2">
                            <textarea
                              value={privateResponseText}
                              onChange={(e) => setPrivateResponseText(e.target.value)}
                              placeholder="Write your response and action taken..."
                              className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 resize-none h-24"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => handlePrivateResponse(complaint.id)}
                                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                              >
                                Send Response
                              </button>
                              <button
                                onClick={() => { setRespondingToPrivate(null); setPrivateResponseText(''); }}
                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col gap-2">
                        <select
                          value={complaint.status}
                          onChange={(e) => handlePrivateStatusChange(complaint.id, e.target.value as Status)}
                          className={`px-3 py-2 rounded-lg border text-sm font-medium ${statusColors[complaint.status]}`}
                        >
                          <option value="pending">Pending</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="resolved">Resolved</option>
                        </select>
                        <button
                          onClick={() => setRespondingToPrivate(complaint.id)}
                          className="px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 text-sm"
                        >
                          💬 Respond
                        </button>
                        <button
                          onClick={() => handlePrivateDelete(complaint.id)}
                          className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm"
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* Resolution Rate */}
            <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-6 border border-indigo-100">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Resolution Rate</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Public Resolution Rate */}
                <div className="text-center">
                  <h4 className="text-sm text-gray-600 mb-3">Public Suggestions</h4>
                  <div className="relative w-40 h-40 mx-auto">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="80" cy="80" r="70" stroke="#e5e7eb" strokeWidth="12" fill="none" />
                      <circle 
                        cx="80" cy="80" r="70" 
                        stroke="url(#gradientPublic)" 
                        strokeWidth="12" 
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={`${overallResolutionRate * 4.4} 440`}
                      />
                      <defs>
                        <linearGradient id="gradientPublic" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#6366f1" />
                          <stop offset="100%" stopColor="#a855f7" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div>
                        <div className="text-3xl font-bold text-indigo-600">{overallResolutionRate}%</div>
                        <div className="text-xs text-gray-500">Resolved</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Private Resolution Rate */}
                {!readOnly && (
                  <div className="text-center">
                    <h4 className="text-sm text-gray-600 mb-3">Private Complaints</h4>
                    <div className="relative w-40 h-40 mx-auto">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="80" cy="80" r="70" stroke="#e5e7eb" strokeWidth="12" fill="none" />
                        <circle 
                          cx="80" cy="80" r="70" 
                          stroke="url(#gradientPrivate)" 
                          strokeWidth="12" 
                          fill="none"
                          strokeLinecap="round"
                          strokeDasharray={`${privateResolutionRate * 4.4} 440`}
                        />
                        <defs>
                          <linearGradient id="gradientPrivate" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#ef4444" />
                            <stop offset="100%" stopColor="#f97316" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div>
                          <div className="text-3xl font-bold text-red-600">{privateResolutionRate}%</div>
                          <div className="text-xs text-gray-500">Resolved</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Category Distribution */}
            <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-6 border border-indigo-100">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Category Distribution</h3>
              <div className="space-y-4">
                {Object.entries(categoryStats).map(([cat, count]) => {
                  const percentage = publicStats.total > 0 ? (count / publicStats.total) * 100 : 0;
                  return (
                    <div key={cat} className="flex items-center gap-4">
                      <span className="text-2xl w-10">{categoryIcons[cat as Category]}</span>
                      <div className="flex-1">
                        <div className="flex justify-between mb-1">
                          <span className="text-sm font-medium capitalize text-gray-700">{cat}</span>
                          <span className="text-sm text-gray-500">{count} ({Math.round(percentage)}%)</span>
                        </div>
                        <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-500"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Status Overview */}
            <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-6 border border-indigo-100">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Status Overview</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-yellow-50 rounded-2xl">
                  <div className="text-3xl font-bold text-yellow-600">{publicStats.pending}</div>
                  <div className="text-sm text-gray-600">Pending</div>
                  <div className="mt-2 h-2 bg-yellow-200 rounded-full">
                    <div 
                      className="h-full bg-yellow-500 rounded-full"
                      style={{ width: `${publicStats.total > 0 ? (publicStats.pending / publicStats.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-2xl">
                  <div className="text-3xl font-bold text-blue-600">{publicStats.reviewed}</div>
                  <div className="text-sm text-gray-600">Reviewed</div>
                  <div className="mt-2 h-2 bg-blue-200 rounded-full">
                    <div 
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${publicStats.total > 0 ? (publicStats.reviewed / publicStats.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-2xl">
                  <div className="text-3xl font-bold text-green-600">{publicStats.resolved}</div>
                  <div className="text-sm text-gray-600">Resolved</div>
                  <div className="mt-2 h-2 bg-green-200 rounded-full">
                    <div 
                      className="h-full bg-green-500 rounded-full"
                      style={{ width: `${publicStats.total > 0 ? (publicStats.resolved / publicStats.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
