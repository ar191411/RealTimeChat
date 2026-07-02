import { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import api from '../../utils/api';
import { useChat } from '../../context/ChatContext';
import { formatRelative } from '../../utils/helpers';

export default function NotificationBell() {
  const { notifications, setNotifications } = useChat();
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

  const handleOpen = () => {
    setOpen((v) => !v);
    if (!open) loadNotifications();
  };

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((ns) =>
        ns.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // silent
    }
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
        className="relative p-2 text-gray-400 hover:text-gray-100 rounded-lg hover:bg-gray-700/50"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-red-500 text-white rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 w-80 bg-gray-800 border border-gray-700 rounded-xl shadow-xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
            <span className="text-sm font-semibold text-gray-100">Notifications</span>
            {unread > 0 && (
              <button onClick={markAll} className="text-xs text-indigo-400 hover:text-indigo-300">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-gray-700/50">
            {notifications.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-8">No notifications</p>
            )}
            {notifications.map((n) => (
              <div
                key={n._id}
                onClick={() => markRead(n._id)}
                className={`px-4 py-3 cursor-pointer hover:bg-gray-700/50 ${
                  !n.isRead ? 'bg-indigo-900/20' : ''
                }`}
              >
                <p className="text-sm text-gray-200 leading-snug">{n.body}</p>
                <p className="text-xs text-gray-500 mt-0.5">{formatRelative(n.createdAt)}</p>
                {!n.isRead && (
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
