import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import SearchMessages from './SearchMessages';
import UserList from './UserList';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import { ArrowLeft, Hash, Search, Users, Info, Phone, Video, X } from 'lucide-react';
import { getGreeting } from '../../utils/helpers';
import toast from 'react-hot-toast';

export default function ChatWindow({ onOpenGroupInfo, onOpenUserProfile }) {
  const { activeChat, messages, typingUsers, loadMessages, closeChat } = useChat();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { onlineUsers, emit } = useSocket();
  
  const [showSearch, setShowSearch] = useState(false);
  const [showUserList, setShowUserList] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [greetingVisible, setGreetingVisible] = useState(false);
  const prevChatId = useRef(null);

  const chatId = activeChat?.id;
  const chatMessages = messages[chatId] || [];
  const chatType = activeChat?.type;
  const chatData = activeChat?.data;

  const startCall = (mode) => {
    if (!chatId || !chatType) {
      console.log('No active chat selected');
      return;
    }


    console.log('Starting call:', { chatId, chatType, mode });

    emit('call_invite', {
      roomId: chatId,
      type: chatType,
      mode,
    });
  };

  // Show greeting when entering a new chat
  useEffect(() => {
    if (chatId && chatId !== prevChatId.current && chatType === 'group') {
      const g = getGreeting();
      setGreeting(`${g}, ${user?.username}! Welcome to ${chatData?.name || 'the group'} 👋`);
      setGreetingVisible(true);
      const timer = setTimeout(() => setGreetingVisible(false), 6000);
      prevChatId.current = chatId;
      return () => clearTimeout(timer);
    }
    prevChatId.current = chatId;
  }, [chatId]);

  const getOtherParticipant = () => {
    if (chatType !== 'dm') return null;
    return chatData?.participants?.find((p) => p._id !== user?._id);
  };

  const otherUser = getOtherParticipant();

  const getTitle = () => {
    if (chatType === 'group') return chatData?.name || 'Group Chat';
    if (otherUser) return otherUser.username;
    return 'Chat';
  };

  const getSubtitle = () => {
    if (chatType === 'group') return `${chatData?.members?.length || 0} members`;
    if (otherUser) {
      const isOnline = onlineUsers.has(otherUser._id);
      return isOnline ? 'Online' : 'Offline';
    }
    return '';
  };

  // Typing indicator for current room
  const typing = typingUsers[chatId] || [];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="px-4 py-3 bg-green-700 border-b border-white flex items-center gap-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <button
            onClick={() => {
              closeChat();
              navigate('/chat');
            }}
            className="p-2 rounded-lg text-white hover:bg-green-800 transition-colors"
            title="Back to Chats"
          >
            <ArrowLeft size={22} />
          </button>
          {chatType === 'group' ? (
            <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center flex-shrink-0">
              {chatData?.avatar ? (
                <img src={chatData.avatar} className="w-full h-full object-cover rounded-lg" alt="" />
              ) : (
                <Hash size={18} className="text-gray-700" />
              )}
            </div>
          ) : (
            <div className="relative flex-shrink-0">
              <Avatar user={otherUser} size="sm" />
              <StatusBadge
                status={onlineUsers.has(otherUser?._id) ? 'online' : otherUser?.status}
                size="xs"
              />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-semibold text-white truncate">{getTitle()}</h2>
            <p className="text-xs text-white truncate">{getSubtitle()}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Audio Call */}
          <button
            onClick={() => startCall('audio')}
            className="p-2 text-white hover:text-white hover:bg-gray-700 rounded-lg"
            title="Audio Call"
          >
            <Phone size={16} />
          </button>

          {/* Video Call */}
          <button
            onClick={() => startCall('video')}
            className="p-2 text-white hover:text-white hover:bg-gray-700 rounded-lg"
            title="Video Call"
          >
            <Video size={16} />
          </button>
          <button
            onClick={() => setShowSearch((v) => !v)}
            className={`p-2 rounded-lg transition-colors ${
              showSearch ? 'bg-green-700 text-white' : 'text-white hover:text-white hover:bg-gray-700'
            }`}
            title="Search messages"
          >
            <Search size={16} />
          </button>
          {chatType === 'group' && (
            <>
              <button
                onClick={() => setShowUserList((v) => !v)}
                className={`p-2 rounded-lg transition-colors ${
                  showUserList ? 'bg-green-700 text-white' : 'text-white hover:text-white hover:bg-gray-700'
                }`}
                title="Members"
              >
                <Users size={16} />
              </button>
              <button
                onClick={onOpenGroupInfo}
                className="p-2 text-white hover:text-white hover:bg-gray-700 rounded-lg"
                title="Group info"
              >
                <Info size={16} />
              </button>
            </>
          )}
          {chatType === 'dm' && (
            <button
              onClick={() => onOpenUserProfile(otherUser)}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg"
            >
              <Info size={16} />
            </button>
          )}
        </div>
      </header>
     

      {/* Search panel */}
      {showSearch && (
        <div className="border-b border-green-700 bg-white">
          <SearchMessages groupId={chatType === 'group' ? chatId : null}
            conversationId={chatType === 'dm' ? chatId : null}
            members={chatData?.members || []}
            participants={chatData?.participants || []}/>
        </div>
      )}

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Messages */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Greeting banner (only visible to current user) */}
          {greetingVisible && (
            <div className="mx-4 mt-3 px-4 py-2.5 bg-green-200 border border-green-700 rounded-xl
                            flex items-center justify-between text-sm text-brand-300 animate-fade-in">
              <span>🌟 {greeting}</span>
              <button onClick={() => setGreetingVisible(false)} className="ml-2 hover:text-white">
                <X size={14} />
              </button>
            </div>
          )}

          {/* Messages list */}
          <MessageList
            messages={chatMessages}
            onOpenUserProfile={onOpenUserProfile}
          />

          {/* Typing indicator */}
          {typing.length > 0 && (
            <div className="px-4 py-2 flex items-center gap-2 text-xs text-gray-400">
              <div className="flex gap-1">
                <div className="typing-dot" style={{ animationDelay: '0ms' }} />
                <div className="typing-dot" style={{ animationDelay: '160ms' }} />
                <div className="typing-dot" style={{ animationDelay: '320ms' }} />
              </div>
              <span>
                {typing.map((t) => t.username).join(', ')}{' '}
                {typing.length === 1 ? 'is' : 'are'} typing...
              </span>
            </div>
          )}

          {/* Input */}
          <MessageInput />
        </div>

        {/* User list panel */}
        {showUserList && chatType === 'group' && (
          <div className="w-56 border-l border-green-700 bg-white overflow-y-auto flex-shrink-0">
            <UserList
              groupId={chatId}
              members={chatData?.members || []}
              onOpenUserProfile={onOpenUserProfile}
            />
          </div>
        )}
      </div>
    </div>
  );
}
