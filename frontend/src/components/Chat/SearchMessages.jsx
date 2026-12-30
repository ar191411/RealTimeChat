
import { useState, useCallback } from 'react';
import { Search, X, Filter } from 'lucide-react';
import api from '../../utils/api';
import MessageBubble from './MessageBubble';
import { useAuth } from '../../context/AuthContext';

export default function SearchMessages({
  groupId,
  conversationId,
  members = [],
  participants = [],
}) {
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    before: '',
    after: '',
    senderId: '',
    contentType: '',
  });

  const [showFilters, setShowFilters] = useState(false);

  // Get users for user filter
  const users = groupId
    ? members.map((member) => member.user).filter(Boolean)
    : participants.filter(Boolean);

  // Search messages
  const search = useCallback(async (q) => {
    if (!q.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);

    try {
      const params = {
        q,
        ...(groupId && { groupId }),
        ...(conversationId && { conversationId }),
      };

      if (filters.before) params.before = filters.before;
      if (filters.after) params.after = filters.after;
      if (filters.senderId) params.senderId = filters.senderId;
      if (filters.contentType) params.contentType = filters.contentType;

      const { data } = await api.get('/messages/search', { params });

      setResults(data.messages || []);
    } catch (error) {
      console.error('Message search failed:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [groupId, conversationId, filters]);

  // Apply filters
  const applyFilters = () => {
    if (!query.trim()) {
      console.log('Please enter a search keyword');
      return;
    }

    search(query);
  };

  // Search input with debounce
  const handleSearch = (e) => {
    const val = e.target.value;
    setQuery(val);

    clearTimeout(window._searchTimer);

    if (!val.trim()) {
      setResults([]);
      return;
    }

    window._searchTimer = setTimeout(() => {
      search(val);
    }, 400);
  };

  // Clear search
  const clearSearch = () => {
    clearTimeout(window._searchTimer);
    setQuery('');
    setResults([]);
  };

  return (
    <div className="p-3">
      {/* Search Bar */}
      <div className="flex items-center gap-2 mb-2">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500"
          />

          <input
            type="text"
            className="w-full pl-8 pr-8 py-1.5 bg-gray-700 text-gray-100 rounded-lg text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="Search messages..."
            value={query}
            onChange={handleSearch}
            autoFocus
          />

          {query && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`p-1.5 rounded-lg transition-colors ${showFilters
            ? 'bg-brand-600 text-white'
            : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
        >
          <Filter size={16} />
        </button>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2 mb-2">

          {/* After Date */}
          <input
            type="date"
            className="input-field text-xs py-1"
            value={filters.after}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                after: e.target.value,
              }))
            }
          />

          {/* Before Date */}
          <input
            type="date"
            className="input-field text-xs py-1"
            value={filters.before}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                before: e.target.value,
              }))
            }
          />

          {/* Content Type */}
          <select
            className="input-field text-xs py-1"
            value={filters.contentType}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                contentType: e.target.value,
              }))
            }
          >
            <option value="">All Content Types</option>
            <option value="text">Text</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
            <option value="audio">Audio</option>
            <option value="document">Documents</option>
            <option value="gif">GIFs</option>
          </select>

          {/* User Filter */}
          <select
            className="input-field text-xs py-1"
            value={filters.senderId}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                senderId: e.target.value,
              }))
            }
          >
            <option value="">All Users</option>

            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.username}
              </option>
            ))}
          </select>

          {/* Apply Filters */}
          <button
            type="button"
            onClick={applyFilters}
            className="px-3 py-1 bg-brand-600 text-white text-xs rounded-lg hover:bg-brand-700"
          >
            Apply Filters
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-3">
          <span className="w-5 h-5 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
        </div>
      )}

      {/* Search Results */}
      {results.length > 0 && (
        <div className="max-h-64 overflow-y-auto space-y-1 mt-1">
          <p className="text-xs text-gray-500 mb-2">
            {results.length} result(s)
          </p>

          {results.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              isOwn={msg.sender?._id === user?._id}
              isConsecutive={false}
              onOpenUserProfile={() => { }}
            />
          ))}
        </div>
      )}

      {/* No Results */}
      {!loading && query && results.length === 0 && (
        <p className="text-xs text-gray-500 text-center py-3">
          No messages found
        </p>
      )}
    </div>
  );
}
