import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Trash2, CheckCircle, Flag } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatRelative } from '../../utils/helpers';

export default function ContentModeration() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openActionId, setOpenActionId] = useState(null);

  useEffect(() => {
    api.get('/admin/flagged')
      .then(({ data }) => setMessages(data.messages || []))
      .finally(() => setLoading(false));
  }, []);

  const handleModerate = async (id, action) => {
    try {
      await api.put(`/admin/messages/${id}/moderate`, { action });
      setMessages((ms) => ms.filter((m) => m._id !== id));
      toast.success(action === 'delete' ? 'Message deleted' : 'Flag dismissed');
    } catch {
      toast.error('Failed');
    }
  };
  const handleBlockUser = async (userId) => {
    if (!window.confirm('Are you sure you want to block this user?')) return;

    try {
      await api.post(`/admin/users/${userId}/block`, {
        reason: 'Blocked due to inappropriate content',
      });

      setMessages((ms) =>
        ms.filter((m) => m.sender?._id !== userId)
      );

      toast.success('User blocked successfully');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to block user');
    }
  };

  return (
    <div className="p-6 max-w-3xl space-y-4">
      <h1 className="text-xl font-bold text-gray-100">Content Moderation</h1>
      <p className="text-sm text-gray-400">Flagged messages awaiting review</p>

      {loading && <p className="text-gray-500">Loading…</p>}

      {!loading && messages.length === 0 && (
        <div className="card text-center py-12 text-gray-500">
          <CheckCircle size={32} className="mx-auto mb-2 text-green-500" />
          No flagged messages
        </div>
      )}

      <div className="space-y-3">
        {messages.map((m) => (
          <div key={m._id} className="card">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Flag size={12} className="text-red-400" />
                  <span className="text-xs text-gray-400">
                    {m.sender?.username ?? 'Unknown'} · {formatRelative(m.createdAt)}
                  </span>
                  {m.flagReason && (
                    <span className="text-xs bg-red-900/30 text-red-400 px-2 py-0.5 rounded-full">
                      {m.flagReason}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-200 whitespace-pre-wrap break-words">
                  {m.isDeleted ? <em className="text-gray-500">Message deleted</em> : m.content}
                </p>
              </div>
              <div className="flex flex-col gap-1.5 flex-shrink-0 relative">

                <button
                  onClick={() =>
                    setOpenActionId(openActionId === m._id ? null : m._id)
                  }
                  className="text-xs px-3 py-1.5 rounded bg-blue-900/40 text-blue-400 hover:bg-blue-900/60"
                >
                  Action ▼
                </button>

                {openActionId === m._id && (
                  <div className="absolute right-0 top-8 z-50 w-36 rounded-lg bg-gray-800 border border-gray-700 shadow-lg">

                    <button
                      onClick={() => {
                        setOpenActionId(null);
                        handleBlockUser(m.sender?._id);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-red-400 hover:bg-gray-700"
                    >
                      Block User
                    </button>

                    <button
                      onClick={() => {
                        setOpenActionId(null);
                        handleModerate(m._id, 'delete');
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-gray-300 hover:bg-gray-700"
                    >
                      Delete Message
                    </button>

                    <button
                      onClick={() => {
                        setOpenActionId(null);
                        handleModerate(m._id, 'dismiss');
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-gray-300 hover:bg-gray-700"
                    >
                      Dismiss
                    </button>

                  </div>
                )}

              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
