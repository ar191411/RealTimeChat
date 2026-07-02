import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import { Crown, UserMinus, Shield, MessageCircle } from 'lucide-react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useChat } from '../../context/ChatContext';

export default function GroupMembers({ group, isGroupAdmin, onOpenUserProfile }) {
  const { user } = useAuth();
  const { onlineUsers } = useSocket();
  const { loadMyGroups, loadConversations, openChat } = useChat();

  const handleRemove = async (memberId) => {
    if (!confirm('Remove this member?')) return;
    try {
      await api.delete(`/groups/${group._id}/members/${memberId}`);
      await loadMyGroups();
      toast.success('Member removed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to remove');
    }
  };

  const handleToggleAdmin = async (memberId, isAlreadyAdmin) => {
    try {
      if (isAlreadyAdmin) {
        await api.delete(`/groups/${group._id}/admins/${memberId}`);
        toast.success('Admin removed');
      } else {
        await api.post(`/groups/${group._id}/admins`, { userId: memberId });
        toast.success('Admin assigned');
      }
      await loadMyGroups();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed');
    }
  };

  const handleDM = async (targetUser) => {
    try {
      const { data } = await api.post(`/messages/dm/${targetUser._id}`, { content: '' });
      await loadConversations();
      openChat('dm', data.conversationId, null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cannot start DM');
    }
  };

  const sortedMembers = [...(group.members || [])].sort((a, b) => {
    const aIsAdmin = group.admins?.some((id) => (id._id || id) === a.user?._id);
    const bIsAdmin = group.admins?.some((id) => (id._id || id) === b.user?._id);
    return bIsAdmin - aIsAdmin;
  });

  return (
    <div className="p-3 space-y-1">
      {sortedMembers.map(({ user: member }) => {
        if (!member) return null;
        const isOnline = onlineUsers.has(member._id);
        const isCurrentUser = member._id === user?._id;
        const memberIsAdmin = group.admins?.some((a) => (a._id || a) === member._id);

        return (
          <div
            key={member._id}
            className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-gray-700/50 group"
          >
            <div className="relative flex-shrink-0">
              <Avatar user={member} size="xs" />
              <StatusBadge status={isOnline ? 'online' : 'offline'} size="xs" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <button
                  className="text-sm text-gray-200 hover:text-white truncate"
                  onClick={() => onOpenUserProfile(member)}
                >
                  {member.username}
                </button>
                {memberIsAdmin && (
                  <Crown size={11} className="text-yellow-400" title="Admin" />
                )}
              </div>
              <p className="text-xs text-gray-500">{isOnline ? 'Online' : 'Offline'}</p>
            </div>

            {/* Group admin actions */}
            {isGroupAdmin && !isCurrentUser && (
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => handleToggleAdmin(member._id, memberIsAdmin)}
                  className={`p-1 rounded transition-colors ${
                    memberIsAdmin
                      ? 'text-yellow-400 hover:text-gray-400'
                      : 'text-gray-500 hover:text-yellow-400'
                  }`}
                  title={memberIsAdmin ? 'Remove admin' : 'Make admin'}
                >
                  <Shield size={13} />
                </button>
                <button
                  onClick={() => handleRemove(member._id)}
                  className="p-1 text-gray-500 hover:text-red-400 rounded"
                  title="Remove from group"
                >
                  <UserMinus size={13} />
                </button>
              </div>
            )}

            {!isCurrentUser && !isGroupAdmin && (
              <button
                onClick={() => handleDM(member)}
                className="p-1 text-gray-500 hover:text-brand-400 opacity-0 group-hover:opacity-100 rounded"
                title="Send DM"
              >
                <MessageCircle size={13} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
