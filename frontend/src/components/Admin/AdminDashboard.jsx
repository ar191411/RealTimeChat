import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Users, MessageSquare, Hash, Activity } from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/analytics')
      .then(({ data }) => setStats(data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-gray-400">Loading…</div>;
  const ov = stats?.overview || {};

  const cards = [
    { label: 'Total Users', value: ov.totalUsers ?? 0, icon: Users, color: 'text-blue-400' },
    { label: 'Active Users (30d)', value: ov.activeUsers ?? 0, icon: Activity, color: 'text-green-400' },
    { label: 'Total Groups', value: ov.totalGroups ?? 0, icon: Hash, color: 'text-purple-400' },
    { label: 'Total Messages', value: ov.totalMessages ?? 0, icon: MessageSquare, color: 'text-yellow-400' },
  ];

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <h1 className="text-xl font-bold text-gray-100">Dashboard</h1>
      <div className="grid grid-cols-2 gap-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center gap-4">
            <Icon size={28} className={color} />
            <div>
              <p className="text-2xl font-bold text-gray-100">{value.toLocaleString()}</p>
              <p className="text-sm text-gray-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Messages per day bar chart (simple CSS) */}
      {stats?.charts?.msgPerDay?.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-4">Messages per Day (last 30 days)</h2>
          <div className="flex items-end gap-1 h-24">
            {stats.charts.msgPerDay.slice(-30).map((d, i) => {
              const max = Math.max(...stats.charts.msgPerDay.map((x) => x.count), 1);
              const pct = (d.count / max) * 100;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group relative">
                  <div
                    className="w-full bg-indigo-500 rounded-t-sm"
                    style={{ height: `${pct}%`, minHeight: d.count > 0 ? 2 : 0 }}
                  />
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] bg-gray-700 text-gray-200 px-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none">
                    {d._id}: {d.count}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Users by role */}
      {stats?.charts?.usersByRole?.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Users by Role</h2>
          <div className="flex flex-wrap gap-3">
            {stats.charts.usersByRole.map((r) => (
              <div key={r._id} className="flex items-center gap-2 bg-gray-700/50 rounded-lg px-3 py-2">
                <span className="text-sm font-medium text-gray-200 capitalize">{r._id}</span>
                <span className="text-xs bg-indigo-600 text-white px-2 py-0.5 rounded-full">{r.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
