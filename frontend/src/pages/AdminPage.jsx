import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AdminDashboard from '../components/Admin/AdminDashboard';
import UserManagement from '../components/Admin/UserManagement';
import GroupManagement from '../components/Admin/GroupManagement';
import ContentModeration from '../components/Admin/ContentModeration';
import Analytics from '../components/Admin/Analytics';
import { LayoutDashboard, Users, MessageSquare, AlertTriangle, BarChart2, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

const navItems = [
  { to: '', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: 'users', label: 'Users', icon: Users },
  { to: 'groups', label: 'Groups', icon: MessageSquare },
  { to: 'moderation', label: 'Moderation', icon: AlertTriangle },
  { to: 'analytics', label: 'Analytics', icon: BarChart2 },
];

export default function AdminPage() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/chat" replace />;

  return (
    <div className="flex h-full bg-gray-600">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-100 border-r border-gray-700 flex flex-col">
        <div className="p-4 border-b border-gray-700">
          <h2 className="text-lg font-bold text-green-700">Admin Panel</h2>
          <p className="text-xs text-green-700 mt-1">Management Console</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-green-700 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-green-700'
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-gray-400">
          <Link
            to="/chat"
            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-400 hover:text-black"
          >
            <ArrowLeft size={16} />
            Back to Chat
          </Link>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-auto bg-gray-100">
        <Routes>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="groups" element={<GroupManagement />} />
          <Route path="moderation" element={<ContentModeration />} />
          <Route path="analytics" element={<Analytics />} />
        </Routes>
      </main>
    </div>
  );
}
