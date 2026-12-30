
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import NotificationBell from '../common/NotificationBell';
import GroupDiscovery from '../Groups/GroupDiscovery';
import CreateGroup from '../Groups/CreateGroup';
import {
  MessageCircle,
  Search,
  Plus,
  Settings,
  LogOut,
  Users,
  ChevronDown,
  ChevronRight,
  Shield,
  X,
} from 'lucide-react';
import { formatMessageTime } from '../../utils/helpers';
import api from '../../utils/api';
import toast from 'react-hot-toast';

export default function ChatSidebar({ onOpenUserProfile }) {
  const { user, logout, isAdmin, isSuperAdmin } = useAuth();

  const {
    groups,
    conversations,
    openChat,
    activeChat,
    unreadCounts,
    loadConversations,
  } = useChat();

  const { onlineUsers } = useSocket();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [showGroupsSection, setShowGroupsSection] = useState(true);
  const [showDMsSection, setShowDMsSection] = useState(true);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupDiscovery, setShowGroupDiscovery] = useState(false);

  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');

  const [statusDropdown, setStatusDropdown] = useState(false);

  // Friends states
  const [showFriends, setShowFriends] = useState(false);
  const [friends, setFriends] = useState([]);
  const [friendsLoading, setFriendsLoading] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleStatusChange = async (status) => {
    try {
      await api.put('/users/me/status', { status });
      setStatusDropdown(false);
      toast.success(`Status set to ${status}`);
    } catch (error) {
      console.error('Status update error:', error);
    }
  };

  // Load and display Friends
  const handleToggleFriends = async () => {
    if (showFriends) {
      setShowFriends(false);
      return;
    }

    setShowFriends(true);
    setFriendsLoading(true);

    try {
      const { data } = await api.get('/users/me/friends');
      setFriends(data.friends || []);
    } catch (error) {
      console.error('Load friends error:', error);
      toast.error('Unable to load friends');
      setFriends([]);
    } finally {
      setFriendsLoading(false);
    }
  };

  // Open New Chat and load registered users
  const handleOpenNewChat = async () => {
    setShowNewChat(true);
    setUserSearch('');
    setLoadingUsers(true);

    try {
      const { data } = await api.get('/users/search');
      setAvailableUsers(data.users || []);
    } catch (error) {
      console.error('Load users error:', error);
      toast.error('Unable to load users');
    } finally {
      setLoadingUsers(false);
    }
  };

  // Start direct message
  const handleSelectNewUser = async (targetUser) => {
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

      setShowNewChat(false);
      toast.success(`Chat with ${targetUser.username} opened`);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || 'Cannot start DM'
      );
    }
  };

  const filteredGroups = groups.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredConversations = conversations.filter((c) => {
    const other = c.participants?.find(
      (p) => p._id !== user?._id
    );

    return other?.username
      ?.toLowerCase()
      .includes(search.toLowerCase());
  });

  const getOtherParticipant = (conv) =>
    conv.participants?.find((p) => p._id !== user?._id);

  const getLastMessagePreview = (message) => {
    if (!message) return '';
    if (message.isDeleted) return 'This message was deleted';
    if (message.content?.trim()) return message.content;

    const attachment = message.attachments?.[0];
    if (!attachment) return '';

    switch (attachment.fileType) {
      case 'image': return '📷 Photo';
      case 'video': return '🎥 Video';
      case 'audio': return '🎵 Audio';
      case 'document': return '📄 Document';
      default: return '📎 Attachment';
    }
  };
  const handleFriendDM = async (friend) => {
    try {
      const { data } = await api.post(
        `/messages/dm/${friend._id}`,
        { content: '' }
      );

      const conversation = {
        _id: data.conversationId,
        participants: [user, friend],
      };

      await loadConversations();

      openChat('dm', data.conversationId, conversation);
      navigate(`/chat/dm/${data.conversationId}`);

      setShowFriends(false);

      toast.success(`Chat with ${friend.username} opened`);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || 'Cannot open chat'
      );
    }
  };

  return (
    <aside className="relative w-64 bg-white border-r border-white flex flex-col overflow-visible">

      {/* Header */}
      <div className="relative p-4 border-b border-green-700 bg-green-700 flex items-center justify-between">

        <h1 className="font-bold text-white text-lg">
          ChatApp
        </h1>

        <div className="flex items-center gap-1">

          <NotificationBell />

          {/* Friends Button */}
          <button
            type="button"
            onClick={handleToggleFriends}
            className="p-1.5 text-white hover:bg-green-800 rounded-lg transition-colors"
            title="My Friends"
          >
            <Users size={18} />
          </button>

          {isAdmin && (
            <Link
              to="/admin"
              className="p-1.5 text-white hover:bg-green-800 rounded-lg transition-colors"
              title="Admin Panel"
            >
              <Shield size={16} />
            </Link>
          )}
        </div>

        {/* Friends Popup */}
        {showFriends && (
          <div className="absolute top-full left-2 mt-2 w-60 max-w-[calc(100vw-1rem)] bg-white rounded-xl shadow-xl border border-green-700 z-50">

            <div className="flex items-center justify-between p-3 bg-green-700 rounded-t-xl">

              <h3 className="text-white font-semibold">
                My Friends ({friends.length})
              </h3>

              <button
                type="button"
                onClick={() => setShowFriends(false)}
                className="text-white hover:text-green-200"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">

              {friendsLoading ? (
                <p className="text-center text-gray-500 py-6">
                  Loading friends...
                </p>
              ) : friends.length === 0 ? (
                <p className="text-center text-gray-500 py-6">
                  No friends yet
                </p>
              ) : (
                    friends.map((friend) => {
                      const isOnline = onlineUsers.has(friend._id);

                      return (
                        <div
                          key={friend._id}
                          className="flex items-center gap-2 p-2 rounded-lg hover:bg-green-50"
                        >
                          <div className="relative flex-shrink-0">
                            <Avatar user={friend} size="sm" />

                            <StatusBadge
                              status={isOnline ? 'online' : friend.status || 'offline'}
                              size="xs"
                            />
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-800 truncate">
                              {friend.username}
                            </p>

                            <p className="text-xs text-gray-500">
                              {isOnline ? 'Online' : 'Offline'}
                            </p>
                          </div>

                          {/* Direct Message Button */}
                          <button
                            onClick={() => handleFriendDM(friend)}
                            className="flex items-center gap-1 px-2 py-1.5 bg-green-700 hover:bg-green-800 text-white rounded-lg text-xs"
                            title="Direct Message"
                          >
                            <MessageCircle size={14} />
                            DM
                          </button>
                        </div>
                      );
                    })
              )}

            </div>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="p-3 border-b border-green-900">
        <div className="relative">

          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500"
          />

          <input
            type="text"
            className="w-full pl-8 pr-3 py-2 bg-white text-black rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-400"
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
              className="flex items-center gap-1 text-xs font-semibold text-black uppercase tracking-wider hover:text-green-300"
            >
              {showGroupsSection
                ? <ChevronDown size={12} />
                : <ChevronRight size={12} />}

              Groups
            </button>

            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">

              <button
                onClick={() => setShowGroupDiscovery(true)}
                className="p-1 text-black hover:text-white rounded"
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
                    onClick={() => {
                      openChat('group', group._id, group);
                      navigate(`/chat/group/${group._id}`);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition-colors group/item ${isActive
                        ? 'bg-green-700 text-white'
                        : 'text-gray-300 hover:bg-green-700 hover:text-white'
                      }`}
                  >

                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm font-bold ${isActive ? 'bg-black' : 'bg-green-700'
                      }`}>
                      {group.avatar ? (
                        <img
                          src={group.avatar}
                          className="w-full h-full object-cover rounded-lg"
                          alt=""
                        />
                      ) : (
                        <img
                          src="/group-icon.png"
                          alt="Group"
                          className="w-full h-full object-contain p-1"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">

                      <div className="flex items-center justify-between gap-1">

                        <span className="text-sm font-medium truncate">
                          {group.name}
                        </span>

                        <div className="flex items-center gap-1 flex-shrink-0">

                          {group.lastMessage?.createdAt && (
                            <span className="text-[10px] text-gray-700">
                              {formatMessageTime(group.lastMessage.createdAt)}
                            </span>
                          )}

                          {unread > 0 && (
                            <span className="ml-1 bg-green-700 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                              {unread > 99 ? '99+' : unread}
                            </span>
                          )}

                        </div>
                      </div>

                      <span className="text-xs text-gray-400 truncate">
                        {group.members?.length} members
                      </span>

                    </div>
                  </button>
                );
              })}

              {filteredGroups.length === 0 && (
                <p className="text-xs text-gray-500 px-2 py-3 text-center">
                  No groups yet
                </p>
              )}
            </div>
          )}
        </div>

        {/* Direct Messages section */}
        <div className="mt-3">

          <div className="px-3 py-1 flex items-center justify-between">

            <button
              onClick={() => setShowDMsSection((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold text-green-950 uppercase tracking-wider hover:text-green-300"
            >
              {showDMsSection
                ? <ChevronDown size={12} />
                : <ChevronRight size={12} />}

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
                    onClick={() => {
                      openChat('dm', conv._id, conv);
                      navigate(`/chat/dm/${conv._id}`);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition-colors ${isActive
                        ? 'bg-green-700 text-white'
                        : 'text-gray-700 hover:bg-green-700 hover:text-white'
                      }`}
                  >

                    <div className="relative flex-shrink-0">
                      <Avatar user={other} size="sm" />

                      <StatusBadge
                        status={isOnline ? 'online' : other.status}
                        size="xs"
                      />
                    </div>

                    <div className="flex-1 min-w-0">

                      <div className="flex items-center justify-between gap-1">

                        <span className="text-sm font-medium truncate">
                          {other.username}
                        </span>

                        <div className="flex items-center gap-1 flex-shrink-0">

                          {conv.lastMessage?.createdAt && (
                            <span className="text-[10px] text-gray-500">
                              {formatMessageTime(conv.lastMessage.createdAt)}
                            </span>
                          )}

                          {unread > 0 && (
                            <span className="ml-1 bg-green-700 text-white text-xs rounded-full px-1.5 py-0.5">
                              {unread}
                            </span>
                          )}

                        </div>
                      </div>

                      {conv.lastMessage && (
                        <p className="text-xs text-green-950 truncate">
                          {getLastMessagePreview(conv.lastMessage)}
                        </p>
                      )}

                    </div>
                  </button>
                );
              })}

              {filteredConversations.length === 0 && (
                <p className="text-xs text-gray-700 px-2 py-3 text-center">
                  No conversations
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* User footer */}
      <div className="p-3 border-t border-green-700 bg-green-700">

        <div className="flex items-center gap-2">

          <div className="relative">
            <Avatar user={user} size="sm" />
            <StatusBadge status={user?.status || 'online'} size="xs" />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">
              {user?.username}
            </p>

            <p className="text-xs text-white truncate">
              {user?.customStatus || user?.role}
            </p>
          </div>

          <div className="flex items-center gap-1">

            <Link
              to="/profile"
              className="p-1.5 text-white hover:text-white hover:bg-gray-700 rounded-lg"
            >
              <Settings size={15} />
            </Link>

            <button
              onClick={handleLogout}
              className="p-1.5 text-white hover:text-white hover:bg-gray-700 rounded-lg"
              title="Logout"
            >
              <LogOut size={15} />
            </button>

          </div>
        </div>
      </div>

      {/* New Chat / New Group Menu */}
      {!activeChat && (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">

          {showNewMenu && (
            <div className="bg-white rounded-xl shadow-xl border border-gray-200 p-2 w-44">

              <button
                onClick={() => {
                  setShowNewMenu(false);
                  handleOpenNewChat();
                }}
                className="w-full flex items-center gap-3 px-3 py-3 text-gray-700 hover:bg-green-50 rounded-lg"
              >
                <MessageCircle size={18} className="text-green-700" />
                <span className="text-sm font-medium">New Chat</span>
              </button>

              {isSuperAdmin && (
                <button
                  onClick={() => {
                    setShowNewMenu(false);
                    setShowCreateGroup(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 text-gray-700 hover:bg-green-50 rounded-lg"
                >
                  <Users size={18} className="text-green-700" />
                  <span className="text-sm font-medium">New Group</span>
                </button>
              )}

            </div>
          )}

          <button
            onClick={() => setShowNewMenu((v) => !v)}
            className="w-14 h-14 rounded-full bg-green-700 hover:bg-green-800 text-white shadow-lg flex items-center justify-center transition-colors"
            title="New Chat / Group"
          >
            <Plus size={26} />
          </button>

        </div>
      )}

      {/* New Chat Users Popup */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">

          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">

            <div className="bg-green-700 px-4 py-4 flex items-center justify-between">
              <h2 className="text-white font-semibold text-lg">
                New Chat
              </h2>

              <button
                onClick={() => setShowNewChat(false)}
                className="text-white hover:bg-green-800 rounded-lg px-3 py-1"
              >
                Close
              </button>
            </div>

            <div className="p-3 border-b border-gray-200">
              <input
                type="text"
                placeholder="Search users..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-800 focus:outline-none focus:ring-2 focus:ring-green-700"
              />
            </div>

            <div className="max-h-96 overflow-y-auto p-2">

              {loadingUsers ? (
                <p className="text-center text-gray-500 py-8">
                  Loading users...
                </p>
              ) : availableUsers.filter((item) =>
                item.username?.toLowerCase().includes(userSearch.toLowerCase())
              ).length === 0 ? (
                <p className="text-center text-gray-500 py-8">
                  No users found
                </p>
              ) : (
                availableUsers
                  .filter((item) =>
                    item.username?.toLowerCase().includes(userSearch.toLowerCase())
                  )
                  .map((targetUser) => (
                    <button
                      key={targetUser._id}
                      onClick={() => handleSelectNewUser(targetUser)}
                      className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-green-50 transition-colors text-left"
                    >
                      <div className="relative">
                        <Avatar user={targetUser} size="sm" />

                        <StatusBadge
                          status={targetUser.status || 'offline'}
                          size="xs"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800">
                          {targetUser.username}
                        </p>

                        <p className="text-xs text-gray-500">
                          {targetUser.customStatus || targetUser.status || 'Offline'}
                        </p>
                      </div>

                      <MessageCircle size={18} className="text-green-700" />
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showCreateGroup && (
        <CreateGroup onClose={() => setShowCreateGroup(false)} />
      )}

      {showGroupDiscovery && (
        <GroupDiscovery onClose={() => setShowGroupDiscovery(false)} />
      )}

    </aside>
  );
}
