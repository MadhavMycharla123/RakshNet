// src/pages/AdminPage.tsx
import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, updateDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { AppUser, UserRole, ScanStats } from '../types';
import { getStats } from '../services/scanService';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const ROLE_ORDER: UserRole[] = ['user', 'analyst', 'admin'];
const ROLE_COLORS: Record<UserRole, string> = {
  user:    'bg-gray-100 text-gray-700',
  analyst: 'bg-blue-100 text-blue-800',
  admin:   'bg-purple-100 text-purple-800'
};

export const AdminPage: React.FC = () => {
  const [users, setUsers]   = useState<AppUser[]>([]);
  const [stats, setStats]   = useState<ScanStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([
      getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'))),
      getStats()
    ]).then(([snap, st]) => {
      setUsers(snap.docs.map(d => ({ ...d.data(), uid: d.id, createdAt: d.data().createdAt?.toDate?.() ?? new Date() })) as AppUser[]);
      setStats(st);
      setLoading(false);
    });
  }, []);

  const handleRoleChange = async (uid: string, newRole: UserRole) => {
    setUpdating(uid);
    await updateDoc(doc(db, 'users', uid), { role: newRole });
    setUsers(prev => prev.map(u => u.uid === uid ? { ...u, role: newRole } : u));
    setUpdating(null);
  };

  const filtered = users.filter(u =>
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.displayName.toLowerCase().includes(search.toLowerCase())
  );

  const PIE_DATA = stats ? [
    { name: 'Safe', value: stats.safePassed, color: '#16a34a' },
    { name: 'Suspicious', value: stats.suspicious, color: '#d97706' },
    { name: 'Phishing', value: stats.phishingDetected, color: '#dc2626' }
  ].filter(d => d.value > 0) : [];

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
        <p className="text-gray-500 text-sm mt-1">Manage users, roles, and view system-wide statistics</p>
      </div>

      {/* System stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Users', value: users.length },
          { label: 'Analysts', value: users.filter(u => u.role === 'analyst').length },
          { label: 'Total Scans', value: stats?.totalScans ?? 0 },
          { label: 'Threats Caught', value: (stats?.phishingDetected ?? 0) + (stats?.suspicious ?? 0) }
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Threat distribution pie */}
        {PIE_DATA.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Threat Distribution</h2>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={PIE_DATA} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value">
                  {PIE_DATA.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip formatter={(v) => [v, '']} contentStyle={{ fontSize: 12 }} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Role distribution */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">User Roles</h2>
          <div className="grid grid-cols-3 gap-4">
            {ROLE_ORDER.map(role => {
              const count = users.filter(u => u.role === role).length;
              return (
                <div key={role} className="text-center">
                  <p className={`text-xs px-2 py-1 rounded-full font-medium ${ROLE_COLORS[role]} mb-2`}>{role}</p>
                  <p className="text-2xl font-bold text-gray-900">{count}</p>
                  <p className="text-xs text-gray-400">{users.length > 0 ? Math.round((count / users.length) * 100) : 0}%</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* User management */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">User Management</h2>
          <input
            type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search users…"
            className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">User</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden sm:table-cell">Scans</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Threats Found</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Role</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(user => (
                <tr key={user.uid} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                        {user.displayName[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 text-xs">{user.displayName}</p>
                        <p className="text-xs text-gray-500">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 hidden sm:table-cell">{user.scansCount ?? 0}</td>
                  <td className="px-4 py-3 text-xs text-red-600 hidden md:table-cell">{user.threatsFound ?? 0}</td>
                  <td className="px-4 py-3">
                    <select
                      value={user.role}
                      disabled={updating === user.uid}
                      onChange={e => handleRoleChange(user.uid, e.target.value as UserRole)}
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                    >
                      {ROLE_ORDER.map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400 hidden lg:table-cell">
                    {user.createdAt instanceof Date
                      ? user.createdAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
                      : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-12 text-gray-400 text-sm">No users found</div>
          )}
        </div>
      </div>
    </div>
  );
};
