import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function GroupManagement() {
  const [groups, setGroups] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/groups');
      setGroups(data.groups || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (group) => {
    if (!confirm(`Delete group "${group.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/groups/${group._id}`);
      setGroups((gs) => gs.filter((g) => g._id !== group._id));
      setTotal((t) => t - 1);
      toast.success('Group deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  return (
    <div className="p-6 max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Group Management</h1>
        <span className="text-sm text-gray-400">{total} groups</span>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-700">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4">Members</th>
              <th className="py-2 pr-4">Created</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700/50">
            {loading ? (
              <tr><td colSpan={5} className="py-8 text-center text-gray-500">Loading…</td></tr>
            ) : groups.map((g) => (
              <tr key={g._id} className="hover:bg-gray-700/30">
                <td className="py-2.5 pr-4 text-gray-200 font-medium">{g.name}</td>
                <td className="py-2.5 pr-4">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${g.type === 'public' ? 'bg-blue-900/40 text-blue-400' : 'bg-gray-700 text-gray-400'}`}>
                    {g.type}
                  </span>
                </td>
                <td className="py-2.5 pr-4 text-gray-400">{g.members?.length ?? 0}</td>
                <td className="py-2.5 pr-4 text-gray-500 text-xs">
                  {new Date(g.createdAt).toLocaleDateString()}
                </td>
                <td className="py-2.5">
                  <button
                    onClick={() => handleDelete(g)}
                    className="p-1.5 text-red-400 hover:bg-red-900/30 rounded"
                    title="Delete group"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
