import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import MessageBubble from './MessageBubble';
import { formatMessageDate, shouldShowDateDivider } from '../../utils/helpers';
import { useChat } from '../../context/ChatContext';

const PAGE_SIZE = 50;

export default function MessageList({ messages, onOpenUserProfile }) {
  const { user } = useAuth();
  const { activeChat, loadMessages } = useChat();
  const bottomRef = useRef(null);
  const containerRef = useRef(null);

  // Per-chat state (reset on chat switch)
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const prevChatId = useRef(null);
  const initialScrollDone = useRef(false);
  const isNearBottom = useRef(true);
  const isFetching = useRef(false);

  // Reset when chat changes
  useEffect(() => {
    if (activeChat?.id !== prevChatId.current) {
      prevChatId.current = activeChat?.id;
      initialScrollDone.current = false;
      isNearBottom.current = true;
      isFetching.current = false;
      setHasMore(true);
      setLoadingOlder(false);
    }
  }, [activeChat?.id]);

  // Scroll to bottom instantly on initial load for this chat
  useEffect(() => {
    if (!initialScrollDone.current && messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'instant' });
      initialScrollDone.current = true;
    }
  }, [messages]);

  // Scroll to bottom smoothly when a new message arrives (only if already near bottom)
  const prevLength = useRef(0);
  useEffect(() => {
    const added = messages.length - prevLength.current;
    prevLength.current = messages.length;
    if (initialScrollDone.current && added > 0 && isNearBottom.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  // Track whether user is near the bottom
  const updateNearBottom = () => {
    const el = containerRef.current;
    if (!el) return;
    isNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  // Load older messages when scrolled to the top
  const handleScroll = async () => {
    updateNearBottom();
    const container = containerRef.current;
    if (!container || container.scrollTop > 80) return;
    if (!hasMore || isFetching.current || messages.length === 0) return;

    isFetching.current = true;
    setLoadingOlder(true);

    const prevScrollHeight = container.scrollHeight;
    const oldest = messages[0];
    const fetched = await loadMessages(activeChat.id, activeChat.type, oldest.createdAt);

    if (fetched.length < PAGE_SIZE) setHasMore(false);

    // Restore scroll position after prepend
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight - prevScrollHeight;
      isFetching.current = false;
      setLoadingOlder(false);
    });
  };

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto px-4 py-2 space-y-1"
      onScroll={handleScroll}
    >
      {/* Top status */}
      {loadingOlder && (
        <div className="flex justify-center py-2">
          <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {!hasMore && messages.length > 0 && (
        <div className="text-center text-xs text-gray-500 py-2">Beginning of conversation</div>
      )}

      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full text-gray-500 text-sm">
          No messages yet. Be the first to say hello!
        </div>
      )}

      {messages.map((message, index) => {
        const showDivider = shouldShowDateDivider(messages, index);
        const prevMsg = index > 0 ? messages[index - 1] : null;
        const isConsecutive =
          prevMsg &&
          prevMsg.sender?._id === message.sender?._id &&
          !showDivider &&
          new Date(message.createdAt) - new Date(prevMsg.createdAt) < 5 * 60 * 1000;

        return (
          <div key={message._id} className="message-enter">
            {showDivider && (
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-gray-700" />
                <span className="text-xs text-gray-500 font-medium px-2">
                  {formatMessageDate(message.createdAt)}
                </span>
                <div className="flex-1 h-px bg-gray-700" />
              </div>
            )}
            <MessageBubble
              message={message}
              isOwn={message.sender?._id === user?._id}
              isConsecutive={isConsecutive}
              onOpenUserProfile={onOpenUserProfile}
            />
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
