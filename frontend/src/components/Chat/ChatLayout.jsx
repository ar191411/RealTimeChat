import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import ChatSidebar from './ChatSidebar';
import ChatWindow from './ChatWindow';
import UserProfile from '../Profile/UserProfile';
import GroupInfo from '../Groups/GroupInfo';

export default function ChatLayout() {
  const { user } = useAuth();
  const { activeChat, openChat, groups, conversations } = useChat();
  const location = useLocation();
  const [rightPanel, setRightPanel] = useState(null);
  const [rightPanelData, setRightPanelData] = useState(null);

  // Restore chat from URL on page load or back/forward navigation
  useEffect(() => {
    const match = location.pathname.match(/^\/chat\/(group|dm)\/([^/]+)$/);
    if (!match) return;
    const [, urlType, urlId] = match;
    if (activeChat?.id === urlId) return;
    if (urlType === 'group' && groups.length > 0) {
      const group = groups.find((g) => g._id === urlId);
      if (group) openChat('group', urlId, group);
    } else if (urlType === 'dm' && conversations.length > 0) {
      const conv = conversations.find((c) => c._id === urlId);
      if (conv) openChat('dm', urlId, conv);
    }
  }, [location.pathname, groups, conversations]);

  const openGroupInfo = () => setRightPanel('group-info');
  const openUserProfile = (userData) => {
    setRightPanelData(userData);
    setRightPanel('user-profile');
  };
  const closeRightPanel = () => { setRightPanel(null); setRightPanelData(null); };

  return (
    <div className="flex h-full overflow-hidden bg-gray-900">
      {/* Left sidebar */}
      <ChatSidebar onOpenUserProfile={openUserProfile} />

      {/* Main chat area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {activeChat ? (
          <ChatWindow
            onOpenGroupInfo={openGroupInfo}
            onOpenUserProfile={openUserProfile}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-4">
              <svg className="w-10 h-10 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-400">Select a conversation</p>
            <p className="text-sm mt-1">or join a group to start chatting</p>
          </div>
        )}
      </main>

      {/* Right panel */}
      {rightPanel && (
        <aside className="w-72 bg-gray-800 border-l border-gray-700 overflow-y-auto">
          {rightPanel === 'group-info' && (
            <GroupInfo onClose={closeRightPanel} onOpenUserProfile={openUserProfile} />
          )}
          {rightPanel === 'user-profile' && (
            <UserProfile userId={rightPanelData?._id} userData={rightPanelData} onClose={closeRightPanel} />
          )}
        </aside>
      )}
    </div>
  );
}
