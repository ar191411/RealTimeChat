import { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import Avatar from '../common/Avatar';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { debounce } from 'lodash';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const limit = 20;

  const load = useCallback(
    debounce(async (q, pg) => {
      setLoading(true);
      try {
        const { data } = await api.get('/admin/users', {
          params: { search: q, page: pg, limit },
        });
        setUsers(data.users || []);
        setTotal(data.total || 0);
      } finally {
        setLoading(false);
      }
    }, 400),
    []
  );

  useEffect(() => { load(search, page); }, [search, page]);

  const handleToggleActive = async (u) => {
    try {
      const { data } = await api.put(`/admin/users/${u._id}`, { isActive: !u.isActive });
      setUsers((us) => us.map((x) => (x._id === u._id ? data.user : x)));
      toast.success(`User ${data.user.isActive ? 'activated' : 'deactivated'}`);
    } catch {
      toast.error('Failed');
    }
  };

  const handleRoleChange = async (u, role) => {
    try {
      const { data } = await api.put(`/admin/users/${u._id}`, { role });
      setUsers((us) => us.map((x) => (x._id === u._id ? data.user : x)));
      toast.success('Role updated');
    } catch {
      toast.error('Failed');
    }
  };

  const pages = Math.ceil(total / limit);

  return (
    <div className="p-6 max-w-5xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">User Management</h1>
        <span className="text-sm text-gray-400">{total} users</span>
      </div>

      <div className="relative w-64">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full pl-8"
          placeholder="Search users…"
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-700">
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700/50">
            {loading ? (
              <tr><td colSpan={5} className="py-8 text-center text-gray-500">Loading…</td></tr>
            ) : users.map((u) => (
              <tr key={u._id} className="hover:bg-gray-700/30">
                <td className="py-2.5 pr-4">
                  <div className="flex items-center gap-2">
                    <Avatar user={u} size="xs" />
                    <span className="text-gray-200">{u.username}</span>
                  </div>
                </td>
                <td className="py-2.5 pr-4 text-gray-400">{u.email}</td>
                <td className="py-2.5 pr-4">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u, e.target.value)}
                    className="bg-gray-700 text-gray-200 text-xs rounded px-2 py-1 border border-gray-600"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                    <option value="superadmin">superadmin</option>
                  </select>
                </td>
                <td className="py-2.5 pr-4">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${u.isActive ? 'bg-green-900/40 text-green-400' : 'bg-red-900/40 text-red-400'}`}>
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="py-2.5">
                  <button
                    onClick={() => handleToggleActive(u)}
                    className={`text-xs px-3 py-1 rounded ${u.isActive ? 'bg-red-900/30 text-red-400 hover:bg-red-900/50' : 'bg-green-900/30 text-green-400 hover:bg-green-900/50'}`}
                  >
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button disabled={page === 1} onClick={() => setPage(page - 1)} className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-40 text-gray-400">
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm text-gray-400">{page} / {pages}</span>
          <button disabled={page === pages} onClick={() => setPage(page + 1)} className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-40 text-gray-400">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
