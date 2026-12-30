import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import { Crown, Shield, MessageCircle, UserMinus } from 'lucide-react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

export default function UserList({ groupId, members, onOpenUserProfile }) {
  const { user, isAdmin } = useAuth();
  const { openChat, loadConversations } = useChat();
  const { onlineUsers } = useSocket();
  const navigate = useNavigate();

  const handleDM = async (targetUser) => {
    try {
      const { data } = await api.post(
        `/messages/dm/${targetUser._id}`,
        { content: '' }
      );

      await loadConversations();

      const conversation = {
        _id: data.conversationId,
        participants: [user, targetUser],
      };

      openChat('dm', data.conversationId, conversation);

      navigate(`/chat/dm/${data.conversationId}`);

      toast.success(`Chat with ${targetUser.username} opened`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cannot start DM');
    }
  };

  const sortedMembers = [...members].sort((a, b) => {
    const aOnline = onlineUsers.has(a.user?._id);
    const bOnline = onlineUsers.has(b.user?._id);
    return bOnline - aOnline;
  });

  return (
    <div className="p-3">
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Members — {members.length}
      </h3>
      <div className="space-y-1">
        {sortedMembers.map(({ user: member, role }) => {
          if (!member) return null;
          const isOnline = onlineUsers.has(member._id);
          const isCurrentUser = member._id === user?._id;

          return (
            <div
              key={member._id}
              className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-gray-700/50 group"
            >
              <div className="relative flex-shrink-0">
                <Avatar user={member} size="xs" />
                <StatusBadge
                  status={isOnline ? 'online' : member.status || 'offline'}
                  size="xs"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <button
                    className="text-sm text-gray-200 hover:text-white truncate"
                    onClick={() => onOpenUserProfile(member)}
                  >
                    {member.username}
                    {isCurrentUser && (
                      <span className="text-gray-500 ml-1">(you)</span>
                    )}
                  </button>
                  {role === 'admin' && (
                    <Crown size={12} className="text-yellow-400 flex-shrink-0" title="Admin" />
                  )}
                </div>
                <p className="text-xs text-gray-500 truncate">
                  {member.customStatus || (isOnline ? 'Online' : 'Offline')}
                </p>
              </div>

              {/* Actions (shown on hover) */}
              {!isCurrentUser && (
                <button
                  onClick={() => handleDM(member)}
                  className="p-1 text-gray-500 hover:text-brand-400 opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Send DM"
                >
                  <MessageCircle size={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
