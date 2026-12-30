import { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import api from '../../utils/api';
import { useChat } from '../../context/ChatContext';
import { formatRelative } from '../../utils/helpers';
import toast from 'react-hot-toast';

export default function NotificationBell() {
  const { notifications, setNotifications, openChat, conversations } = useChat();
  const [open, setOpen] = useState(false);
  const ref = useRef();

  const unread = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications?limit=20');
      setNotifications(data.notifications || []);
    } catch {
      // silent
    }
  };

  const handleOpen = async () => {
    if (open) {
      setOpen(false);
      return;
    }

    setOpen(true);

    await loadNotifications();

    try {
      await api.put('/notifications/read-all');

      setNotifications((ns) =>
        ns.map((n) => ({ ...n, isRead: true }))
      );
    } catch (error) {
      console.error('Mark all notifications read failed:', error);
    }
  };

  const markRead = async (id) => {
    setNotifications((ns) =>
      ns.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );

    try {
      await api.put(`/notifications/${id}/read`);
    } catch (error) {
      console.error('Mark notification read failed:', error);
    }
  };
  const handleFriendResponse = async (notification, accept) => {
    try {
      const senderId =
        typeof notification.sender === 'object'
          ? notification.sender?._id
          : notification.sender;

      if (!senderId) {
        toast.error('Friend details not found');
        return;
      }

      await api.put(`/users/${senderId}/friend-request`, {
        accept,
      });

      // Delete notification from database
      try {
        await api.delete(`/notifications/${notification._id}`);
      } catch (error) {
        console.error('Notification cleanup failed:', error);
      }

      // Remove from notification list
      setNotifications((prev) =>
        prev.filter((n) => n._id !== notification._id)
      );

      toast.success(
        accept ? 'Friend request accepted!' : 'Friend request rejected'
      );

    } catch (error) {
      toast.error(
        error?.response?.data?.message || 'Unable to respond to request'
      );
    }
  };
  const handleNotificationClick = async (n) => {
    await markRead(n._id);

    if (n.data?.conversationId) {
      const conversation = conversations.find(
        (c) => c._id === n.data.conversationId
      );

      if (conversation) {
        openChat('dm', conversation._id, conversation);

      }
    }
    setOpen(false);
  };

  const markAll = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((ns) => ns.map((n) => ({ ...n, isRead: true })));
    } catch {
      // silent
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={handleOpen}
        className="relative p-2 text-white hover:text-gray-100 rounded-lg hover:bg-gray-700/50"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-red-500 text-gray-900 rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-10 w-80  bg-green-700 border border-white rounded-xl shadow-xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-green-700">
            <span className="text-sm font-semibold text-white">Notifications</span>
            {unread > 0 && (
              <button onClick={markAll} className="text-xs text-indigo-400 hover:text-indigo-300">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-gray-200">

            {notifications.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-8">
                No notifications
              </p>
            )}

            {notifications.map((n) => (
              <div
                key={n._id}
                onClick={() => handleNotificationClick(n)}
                className={`px-4 py-3 cursor-pointer hover:bg-green-50 ${!n.isRead ? 'bg-green-50' : 'bg-white'
                  }`}
              >
                <p className="text-sm text-gray-900 leading-snug">
                  {n.body}
                </p>

                <p className="text-xs text-gray-500 mt-1">
                  {formatRelative(n.createdAt)}
                </p>

                {n.type === 'friend_request' && (
                  <div className="flex gap-2 mt-3">

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFriendResponse(n, true);
                      }}
                      className="px-4 py-1.5 bg-green-700 hover:bg-green-800 text-white text-xs rounded-lg"
                    >
                      Accept
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFriendResponse(n, false);
                      }}
                      className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs rounded-lg"
                    >
                      Reject
                    </button>

                  </div>
                )}

                {!n.isRead && (
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-700 mt-2" />
                )}
              </div>
            ))}

          </div>
        </div>
      )}
    </div>
  );
}