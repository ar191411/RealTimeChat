import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { socket } = useSocket();
  const { user } = useAuth();

  const [activeChat, setActiveChat] = useState(null); // { type: 'group'|'dm', id, data }
  const [groups, setGroups] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState({}); // { [roomId]: Message[] }
  const [typingUsers, setTypingUsers] = useState({}); // { [roomId]: [{userId, username}] }
  const [notifications, setNotifications] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({}); // { [roomId]: number }
  const typingTimers = useRef({});

  // Load groups and conversations
  const loadMyGroups = useCallback(async () => {
    try {
      const { data } = await api.get('/groups/my');
      setGroups(data.groups);
    } catch { /* ignore */ }
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const { data } = await api.get('/messages/dm/conversations');
      setConversations(data.conversations);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (user) {
      loadMyGroups();
      loadConversations();
    }
  }, [user, loadMyGroups, loadConversations]);

  // Load messages for a room
  const loadMessages = useCallback(async (chatId, type, before) => {
    try {
      const url =
        type === 'group'
          ? `/messages/group/${chatId}`
          : `/messages/dm/${chatId}`;
      const { data } = await api.get(url, { params: { before, limit: 50 } });
      setMessages((prev) => ({
        ...prev,
        [chatId]: before
          ? [...data.messages, ...(prev[chatId] || [])]
          : data.messages,
      }));
      return data.messages;
    } catch {
      return [];
    }
  }, []);

  // Set active chat
  const openChat = useCallback(
    (type, id, data) => {
      setActiveChat({ type, id, data });
      // Join socket room
      if (socket) {
        if (type === 'group') socket.emit('join_group_room', id);
        else socket.emit('join_dm_room', id);
      }
      loadMessages(id, type);
      // Reset unread count
      setUnreadCounts((prev) => ({ ...prev, [id]: 0 }));
    },
    [socket, loadMessages]
  );

  // Close active chat and return to chat selection
  const closeChat = useCallback(() => {
    if (!activeChat) return;

    if (socket) {
      if (activeChat.type === 'group') {
        socket.emit('leave_group_room', activeChat.id);
      } else {
        socket.emit('leave_dm_room', activeChat.id);
      }
    }

    setActiveChat(null);
  }, [activeChat, socket]);

  // Add message to local state
  const addMessage = useCallback((chatId, message) => {
    console.log('ADDING MESSAGE:', chatId, message._id);

    setMessages((prev) => {
      const existing = prev[chatId] || [];

      if (existing.find((m) => m._id === message._id)) return prev;

      return { ...prev, [chatId]: [...existing, message] };
    });
  }, []);
  // Handle incoming socket events
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (message) => {
      const chatId = message.group || message.conversation;
      addMessage(chatId, message);

      // Increment unread if not active
      if (!activeChat || activeChat.id !== chatId) {
        setUnreadCounts((prev) => ({ ...prev, [chatId]: (prev[chatId] || 0) + 1 }));
      }
      // Update group last message
      if (message.group) {
        setGroups((prev) =>
          prev.map((g) =>
            g._id === message.group
              ? {
                ...g,
                lastMessage: message,
                lastActivity: message.createdAt,
              }
              : g
          )
        );
      }

      // Update conversation last message
      if (message.conversation) {
        setConversations((prev) =>
          prev.map((c) =>
            c._id === message.conversation
              ? { ...c, lastMessage: message, lastActivity: message.createdAt }
              : c
          )
        );
      }
    };

    const handleDMMessage = ({ message, conversationId }) => {
      console.log('DM SOCKET RECEIVED:', message, conversationId);
      addMessage(conversationId, message);

      // Update last message in conversation list
      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversationId
            ? {
              ...c,
              lastMessage: message,
              lastActivity: message.createdAt,
            }
            : c
        )
      );

      // Update unread count
      if (!activeChat || activeChat.id !== conversationId) {
        setUnreadCounts((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || 0) + 1,
        }));
      }
    };

    const handleMessageEdited = (message) => {
      const chatId = message.group || message.conversation;
      setMessages((prev) => ({
        ...prev,
        [chatId]: (prev[chatId] || []).map((m) => (m._id === message._id ? message : m)),
      }));
    };

    const handleMessageDeleted = ({ messageId }) => {
      setMessages((prev) => {
        const updated = {};
        for (const [key, msgs] of Object.entries(prev)) {
          updated[key] = msgs.map((m) =>
            m._id === messageId ? { ...m, isDeleted: true, content: '' } : m
          );
        }
        return updated;
      });
    };

    const handleReactionUpdated = ({ messageId, reactions }) => {
      setMessages((prev) => {
        const updated = {};
        for (const [key, msgs] of Object.entries(prev)) {
          updated[key] = msgs.map((m) => (m._id === messageId ? { ...m, reactions } : m));
        }
        return updated;
      });
    };

    const handleTypingStart = ({ userId, username, avatar, roomId }) => {
      setTypingUsers((prev) => {
        const room = prev[roomId] || [];
        if (room.find((u) => u.userId === userId)) return prev;
        return { ...prev, [roomId]: [...room, { userId, username, avatar }] };
      });
      // Auto-clear after 4 seconds
      clearTimeout(typingTimers.current[`${roomId}_${userId}`]);
      typingTimers.current[`${roomId}_${userId}`] = setTimeout(() => {
        setTypingUsers((prev) => ({
          ...prev,
          [roomId]: (prev[roomId] || []).filter((u) => u.userId !== userId),
        }));
      }, 4000);
    };

    const handleTypingStop = ({ userId, roomId }) => {
      clearTimeout(typingTimers.current[`${roomId}_${userId}`]);
      setTypingUsers((prev) => ({
        ...prev,
        [roomId]: (prev[roomId] || []).filter((u) => u.userId !== userId),
      }));
    };

    const handleGroupMemberJoined = ({ groupId, user: newUser }) => {
      setGroups((prev) =>
        prev.map((g) =>
          g._id === groupId
            ? { ...g, members: [...g.members, { user: newUser, joinedAt: new Date() }] }
            : g
        )
      );
    };

    const handleGroupMemberLeft = ({ groupId, userId }) => {
      setGroups((prev) =>
        prev.map((g) =>
          g._id === groupId
            ? { ...g, members: g.members.filter((m) => m.user._id !== userId) }
            : g
        )
      );
    };

    const handleAddedToGroup = ({ group }) => {
      setGroups((prev) => {
        if (prev.find((g) => g._id === group._id)) return prev;
        toast.success(`Added to group: ${group.name}`);
        return [...prev, group];
      });
    };

    const handleRemovedFromGroup = ({ groupId }) => {
      setGroups((prev) => prev.filter((g) => g._id !== groupId));
      if (activeChat?.id === groupId) setActiveChat(null);
    };

    const handleNotification = (notification) => {
      setNotifications((prev) => [notification, ...prev]);
      toast(notification.body || notification.title, { icon: '🔔' });
    };

    socket.on('new_message', handleNewMessage);
    socket.on('new_dm_message', handleDMMessage);
    socket.on('message_edited', handleMessageEdited);
    socket.on('message_deleted', handleMessageDeleted);
    socket.on('reaction_updated', handleReactionUpdated);
    socket.on('user_typing', handleTypingStart);
    socket.on('user_stop_typing', handleTypingStop);
    socket.on('group_member_joined', handleGroupMemberJoined);
    socket.on('group_member_left', handleGroupMemberLeft);
    socket.on('added_to_group', handleAddedToGroup);
    socket.on('removed_from_group', handleRemovedFromGroup);
    socket.on('notification', handleNotification);

    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('new_dm_message', handleDMMessage);
      socket.off('message_edited', handleMessageEdited);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('reaction_updated', handleReactionUpdated);
      socket.off('user_typing', handleTypingStart);
      socket.off('user_stop_typing', handleTypingStop);
      socket.off('group_member_joined', handleGroupMemberJoined);
      socket.off('group_member_left', handleGroupMemberLeft);
      socket.off('added_to_group', handleAddedToGroup);
      socket.off('removed_from_group', handleRemovedFromGroup);
      socket.off('notification', handleNotification);
    };
  }, [socket, activeChat, addMessage]);

  const value = {
    activeChat,
    openChat,
    closeChat,
    groups,
    setGroups,
    conversations,
    setConversations,
    messages,
    setMessages,
    loadMessages,
    loadMyGroups,
    loadConversations,
    typingUsers,
    notifications,
    setNotifications,
    unreadCounts,
    setUnreadCounts,
    addMessage,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
};

export default ChatContext;
