import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import NotificationBell from '../common/NotificationBell';
import GroupDiscovery from '../Groups/GroupDiscovery';
import CreateGroup from '../Groups/CreateGroup';
import {
  Hash, MessageCircle, Search, Plus, Settings, LogOut,
  Users, ChevronDown, ChevronRight, Shield,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatMessageTime } from '../../utils/helpers';
import api from '../../utils/api';
import toast from 'react-hot-toast';

export default function ChatSidebar({ onOpenUserProfile }) {
  const { user, logout, isAdmin, isSuperAdmin } = useAuth();
  const { groups, conversations, openChat, activeChat, unreadCounts } = useChat();
  const { onlineUsers } = useSocket();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showGroupsSection, setShowGroupsSection] = useState(true);
  const [showDMsSection, setShowDMsSection] = useState(true);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupDiscovery, setShowGroupDiscovery] = useState(false);
  const [statusDropdown, setStatusDropdown] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleStatusChange = async (status) => {
    try {
      await api.put('/users/me/status', { status });
      setStatusDropdown(false);
      toast.success(`Status set to ${status}`);
    } catch { /* ignore */ }
  };

  const filteredGroups = groups.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredConversations = conversations.filter((c) => {
    const other = c.participants?.find((p) => p._id !== user?._id);
    return other?.username?.toLowerCase().includes(search.toLowerCase());
  });

  const getOtherParticipant = (conv) =>
    conv.participants?.find((p) => p._id !== user?._id);

  return (
    <aside className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-gray-700 flex items-center justify-between">
        <h1 className="font-bold text-white text-lg">ChatApp</h1>
        <div className="flex items-center gap-1">
          <NotificationBell />
          {isAdmin && (
            <Link
              to="/admin"
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              title="Admin Panel"
            >
              <Shield size={16} />
            </Link>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="p-3 border-b border-gray-700">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            className="w-full pl-8 pr-3 py-1.5 bg-gray-700 text-gray-100 rounded-lg text-sm
                       placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        {/* Groups section */}
        <div className="mt-2">
          <div className="px-3 py-1 flex items-center justify-between group">
            <button
              onClick={() => setShowGroupsSection((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-200"
            >
              {showGroupsSection ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              Groups
            </button>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setShowGroupDiscovery(true)}
                className="p-1 text-gray-400 hover:text-white rounded"
                title="Discover groups"
              >
                <Search size={13} />
              </button>
              {isSuperAdmin && (
                <button
                  onClick={() => setShowCreateGroup(true)}
                  className="p-1 text-gray-400 hover:text-white rounded"
                  title="Create group"
                >
                  <Plus size={13} />
                </button>
              )}
            </div>
          </div>

          {showGroupsSection && (
            <div className="space-y-0.5 px-2 mt-1">
              {filteredGroups.map((group) => {
                const unread = unreadCounts[group._id] || 0;
                const isActive = activeChat?.id === group._id;
                return (
                  <button
                    key={group._id}
                    onClick={() => { openChat('group', group._id, group); navigate(`/chat/group/${group._id}`); }}
                    className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left
                                transition-colors group/item ${
                                  isActive
                                    ? 'bg-brand-600 text-white'
                                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                                }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0
                                    text-sm font-bold ${isActive ? 'bg-brand-500' : 'bg-gray-700'}`}>
                      {group.avatar ? (
                        <img src={group.avatar} className="w-full h-full object-cover rounded-lg" alt="" />
                      ) : (
                        <Hash size={14} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium truncate">{group.name}</span>
                        {unread > 0 && (
                          <span className="ml-1 bg-brand-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                            {unread > 99 ? '99+' : unread}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-gray-400 truncate">
                        {group.members?.length} members
                      </span>
                    </div>
                  </button>
                );
              })}
              {filteredGroups.length === 0 && (
                <p className="text-xs text-gray-500 px-2 py-3 text-center">No groups yet</p>
              )}
            </div>
          )}
        </div>

        {/* DMs section */}
        <div className="mt-3">
          <div className="px-3 py-1 flex items-center justify-between">
            <button
              onClick={() => setShowDMsSection((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-200"
            >
              {showDMsSection ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              Direct Messages
            </button>
          </div>

          {showDMsSection && (
            <div className="space-y-0.5 px-2 mt-1">
              {filteredConversations.map((conv) => {
                const other = getOtherParticipant(conv);
                if (!other) return null;
                const isOnline = onlineUsers.has(other._id);
                const unread = unreadCounts[conv._id] || 0;
                const isActive = activeChat?.id === conv._id;
                return (
                  <button
                    key={conv._id}
                    onClick={() => { openChat('dm', conv._id, conv); navigate(`/chat/dm/${conv._id}`); }}
                    className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left
                                transition-colors ${
                                  isActive
                                    ? 'bg-brand-600 text-white'
                                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                                }`}
                  >
                    <div className="relative flex-shrink-0">
                      <Avatar user={other} size="sm" />
                      <StatusBadge status={isOnline ? 'online' : other.status} size="xs" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium truncate">{other.username}</span>
                        {unread > 0 && (
                          <span className="ml-1 bg-brand-500 text-white text-xs rounded-full px-1.5 py-0.5">
                            {unread}
                          </span>
                        )}
                      </div>
                      {conv.lastMessage && (
                        <p className="text-xs text-gray-400 truncate">
                          {conv.lastMessage.content || '[attachment]'}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
              {filteredConversations.length === 0 && (
                <p className="text-xs text-gray-500 px-2 py-3 text-center">No conversations</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* User footer */}
      <div className="p-3 border-t border-gray-700 bg-gray-800/50">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Avatar user={user} size="sm" />
            <StatusBadge status={user?.status || 'online'} size="xs" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.username}</p>
            <p className="text-xs text-gray-400 truncate">{user?.customStatus || user?.role}</p>
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/profile"
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg"
            >
              <Settings size={15} />
            </Link>
            <button
              onClick={handleLogout}
              className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded-lg"
              title="Logout"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showCreateGroup && <CreateGroup onClose={() => setShowCreateGroup(false)} />}
      {showGroupDiscovery && <GroupDiscovery onClose={() => setShowGroupDiscovery(false)} />}
    </aside>
  );
}
