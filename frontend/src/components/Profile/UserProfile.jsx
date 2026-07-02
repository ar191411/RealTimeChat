import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import { useSocket } from '../../context/SocketContext';
import { X, MessageCircle, UserPlus, UserMinus, ShieldOff } from 'lucide-react';
import toast from 'react-hot-toast';

export default function UserProfile({ userId, onClose }) {
  const { user: me } = useAuth();
  const { onlineUsers } = useSocket();
  const { openChat, loadConversations } = useChat();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!userId) return;
    api.get(`/users/${userId}`)
      .then(({ data }) => {
        setProfile(data.user);
        setBlocked(data.user.isBlockedByMe || false);
      })
      .catch(() => toast.error('Could not load profile'))
      .finally(() => setLoading(false));
  }, [userId]);

  const handleDM = async () => {
    if (!profile) return;
    try {
      const { data } = await api.post(`/messages/dm/${profile._id}`, { content: '' });
      await loadConversations();
      openChat('dm', data.conversationId, null);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cannot DM this user');
    }
  };

  const handleBlock = async () => {
    try {
      if (blocked) {
        await api.delete(`/users/${profile._id}/block`);
        setBlocked(false);
        toast.success('User unblocked');
      } else {
        await api.post(`/users/${profile._id}/block`);
        setBlocked(true);
        toast.success('User blocked');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed');
    }
  };

  const handleFriendRequest = async () => {
    try {
      await api.post(`/users/${profile._id}/friend-request`);
      toast.success('Friend request sent');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed');
    }
  };

  const isMe = profile?._id === me?._id;
  const isOnline = profile && onlineUsers.has(profile._id);

  return (
    <div className="w-72 bg-gray-800 border-l border-gray-700 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <h3 className="text-sm font-semibold text-gray-100">Profile</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-200">
          <X size={16} />
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">Loading…</div>
      ) : !profile ? (
        <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">Not found</div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {/* Banner */}
          <div className="h-16 bg-gradient-to-r from-indigo-700 to-purple-700" />
          <div className="px-4 pb-4">
            <div className="relative -mt-8 mb-3">
              <div className="relative inline-block">
                <Avatar user={profile} size="lg" />
                <StatusBadge status={isOnline ? 'online' : profile.status} size="sm" />
              </div>
            </div>
            <h2 className="text-base font-bold text-white">{profile.username}</h2>
            {profile.customStatus && (
              <p className="text-xs text-gray-400 italic">{profile.customStatus}</p>
            )}
            {profile.bio && (
              <p className="text-sm text-gray-300 mt-2 leading-relaxed">{profile.bio}</p>
            )}
            <p className="text-xs text-gray-500 mt-1 capitalize">
              {isOnline ? 'Online' : profile.status || 'Offline'}
            </p>

            {!isMe && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={handleDM}
                  className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1"
                >
                  <MessageCircle size={12} />
                  Message
                </button>
                <button
                  onClick={handleFriendRequest}
                  className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1"
                >
                  <UserPlus size={12} />
                  Add Friend
                </button>
                <button
                  onClick={handleBlock}
                  className={`text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 ${
                    blocked
                      ? 'bg-gray-600 hover:bg-gray-500 text-gray-200'
                      : 'bg-red-900/40 hover:bg-red-800/50 text-red-400'
                  }`}
                >
                  {blocked ? <ShieldOff size={12} /> : <UserMinus size={12} />}
                  {blocked ? 'Unblock' : 'Block'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
