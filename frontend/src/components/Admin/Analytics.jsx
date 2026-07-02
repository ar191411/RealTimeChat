import { useState, useEffect } from 'react';
import api from '../../utils/api';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/analytics')
      .then(({ data }) => setData(data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-gray-400">Loading…</div>;
  if (!data) return <div className="p-8 text-gray-500">No data available</div>;

  const msgPerDay = data.charts?.msgPerDay || [];
  const topGroups = data.charts?.topGroups || [];
  const usersByRole = data.charts?.usersByRole || [];
  const maxMsg = Math.max(...msgPerDay.map((d) => d.count), 1);
  const maxGroup = Math.max(...topGroups.map((g) => g.messageCount), 1);

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <h1 className="text-xl font-bold text-gray-100">Analytics</h1>

      {/* Messages per day */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-300 mb-4">Messages per Day (last 30 days)</h2>
        <div className="flex items-end gap-1 h-32 w-full">
          {msgPerDay.slice(-30).map((d, i) => {
            const pct = (d.count / maxMsg) * 100;
            return (
              <div key={i} className="flex-1 flex flex-col items-center relative group">
                <div
                  className="w-full bg-indigo-500 hover:bg-indigo-400 rounded-t-sm transition-colors"
                  style={{ height: `${pct}%`, minHeight: d.count > 0 ? 3 : 0 }}
                />
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 text-[10px] bg-gray-700 text-gray-100 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none">
                  {d._id}: {d.count}
                </div>
              </div>
            );
          })}
        </div>
        {msgPerDay.length > 0 && (
          <div className="flex justify-between text-[10px] text-gray-600 mt-1">
            <span>{msgPerDay[0]?._id}</span>
            <span>{msgPerDay[msgPerDay.length - 1]?._id}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Top Groups */}
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Top Active Groups</h2>
          <div className="space-y-2">
            {topGroups.map((g) => (
              <div key={g._id} className="flex items-center gap-2">
                <span className="text-xs text-gray-300 w-28 truncate">{g.name}</span>
                <div className="flex-1 bg-gray-700 rounded-full h-1.5">
                  <div
                    className="bg-purple-500 h-1.5 rounded-full"
                    style={{ width: `${(g.messageCount / maxGroup) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400 w-8 text-right">{g.messageCount}</span>
              </div>
            ))}
            {topGroups.length === 0 && <p className="text-xs text-gray-500">No data</p>}
          </div>
        </div>

        {/* Users by Role */}
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Users by Role</h2>
          <div className="space-y-2">
            {usersByRole.map((r) => {
              const total = usersByRole.reduce((s, x) => s + x.count, 0);
              const pct = total ? Math.round((r.count / total) * 100) : 0;
              return (
                <div key={r._id} className="flex items-center gap-2">
                  <span className="text-xs text-gray-300 w-24 capitalize">{r._id}</span>
                  <div className="flex-1 bg-gray-700 rounded-full h-1.5">
                    <div
                      className="bg-blue-500 h-1.5 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-400 w-8 text-right">{r.count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
