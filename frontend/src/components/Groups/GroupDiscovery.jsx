import { useState, useEffect, useCallback } from 'react';
import Modal from '../common/Modal';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useChat } from '../../context/ChatContext';
import Avatar from '../common/Avatar';
import { Search, Users, Lock, Globe } from 'lucide-react';
import { debounce } from 'lodash';

export default function GroupDiscovery({ onClose }) {
  const { loadMyGroups, openChat } = useChat();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(null);

  const search = useCallback(
    debounce(async (q) => {
      setLoading(true);
      try {
        const { data } = await api.get('/groups', { params: { search: q, type: 'public', limit: 20 } });
        setResults(data.groups || []);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    }, 400),
    []
  );

  useEffect(() => {
    search(query);
  }, [query, search]);

  const handleJoin = async (group) => {
    setJoining(group._id);
    try {
      await api.post(`/groups/${group._id}/join`);
      await loadMyGroups();
      openChat('group', group._id, group);
      toast.success(`Joined ${group.name}`);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to join');
    } finally {
      setJoining(null);
    }
  };

  return (
    <Modal title="Discover Groups" onClose={onClose}>
      <div className="space-y-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field w-full pl-8"
            placeholder="Search public groups…"
            autoFocus
          />
        </div>

        <div className="max-h-72 overflow-y-auto space-y-1">
          {loading && (
            <p className="text-sm text-center text-gray-500 py-6">Searching…</p>
          )}
          {!loading && results.length === 0 && (
            <p className="text-sm text-center text-gray-500 py-6">No groups found</p>
          )}
          {results.map((group) => (
            <div
              key={group._id}
              className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-700/50"
            >
              <Avatar user={{ username: group.name, avatar: group.avatar }} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  {group.type === 'private' ? (
                    <Lock size={11} className="text-gray-400" />
                  ) : (
                    <Globe size={11} className="text-blue-400" />
                  )}
                  <span className="text-sm text-gray-100 font-medium truncate">{group.name}</span>
                </div>
                {group.description && (
                  <p className="text-xs text-gray-400 truncate">{group.description}</p>
                )}
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <Users size={10} />
                  {group.members?.length ?? 0} members
                </p>
              </div>
              <button
                onClick={() => handleJoin(group)}
                disabled={joining === group._id}
                className="btn-primary text-xs px-3 py-1.5 flex-shrink-0"
              >
                {joining === group._id ? '…' : 'Join'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
