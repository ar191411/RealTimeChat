import { useState, useCallback } from 'react';
import { Search, X, Filter } from 'lucide-react';
import api from '../../utils/api';
import MessageBubble from './MessageBubble';
import { useAuth } from '../../context/AuthContext';

export default function SearchMessages({ groupId }) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ before: '', after: '', senderId: '' });
  const [showFilters, setShowFilters] = useState(false);

  const search = useCallback(async (q) => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    try {
      const params = { q, ...(groupId && { groupId }) };
      if (filters.before) params.before = filters.before;
      if (filters.after) params.after = filters.after;
      if (filters.senderId) params.senderId = filters.senderId;
      const { data } = await api.get('/messages/search', { params });
      setResults(data.messages);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [groupId, filters]);

  const handleSearch = (e) => {
    const val = e.target.value;
    setQuery(val);
    // Debounce
    clearTimeout(window._searchTimer);
    window._searchTimer = setTimeout(() => search(val), 400);
  };

  return (
    <div className="p-3">
      <div className="flex items-center gap-2 mb-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            className="w-full pl-8 pr-8 py-1.5 bg-gray-700 text-gray-100 rounded-lg text-sm
                       placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="Search messages..."
            value={query}
            onChange={handleSearch}
            autoFocus
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setResults([]); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowFilters((v) => !v)}
          className={`p-1.5 rounded-lg transition-colors ${
            showFilters ? 'bg-brand-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700'
          }`}
        >
          <Filter size={16} />
        </button>
      </div>

      {showFilters && (
        <div className="flex gap-2 mb-2">
          <input
            type="date"
            className="input-field text-xs py-1"
            placeholder="After date"
            value={filters.after}
            onChange={(e) => setFilters((p) => ({ ...p, after: e.target.value }))}
          />
          <input
            type="date"
            className="input-field text-xs py-1"
            placeholder="Before date"
            value={filters.before}
            onChange={(e) => setFilters((p) => ({ ...p, before: e.target.value }))}
          />
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-3">
          <span className="w-5 h-5 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
        </div>
      )}

      {results.length > 0 && (
        <div className="max-h-64 overflow-y-auto space-y-1 mt-1">
          <p className="text-xs text-gray-500 mb-2">{results.length} result(s)</p>
          {results.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              isOwn={msg.sender?._id === user?._id}
              isConsecutive={false}
              onOpenUserProfile={() => {}}
            />
          ))}
        </div>
      )}

      {!loading && query && results.length === 0 && (
        <p className="text-xs text-gray-500 text-center py-3">No messages found</p>
      )}
    </div>
  );
}
