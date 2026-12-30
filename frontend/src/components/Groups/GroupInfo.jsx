import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';
import { X, Crown, Shield, UserMinus, UserPlus, Trash2, Settings, Camera } from 'lucide-react';

import GroupMembers from './GroupMembers';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useState, useRef } from 'react';

export default function GroupInfo({ onClose, onOpenUserProfile }) {
  const { activeChat, groups, setGroups, loadMyGroups } = useChat();
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState('info'); // info | members
  const [addingUser, setAddingUser] = useState(false);
  const [searchUser, setSearchUser] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef(null);

  const group = groups.find((g) => g._id === activeChat?.id) || activeChat?.data;
  if (!group) return null;

  const isGroupAdmin = group.admins?.some((a) => (a._id || a) === user?._id) ||
    group.createdBy?._id === user?._id ||
    user?.role === 'superadmin';
  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    setUploadingAvatar(true);

    try {
      const { data } = await api.put(
        `/groups/${group._id}`,
        formData
      );

      setGroups((prev) =>
        prev.map((g) =>
          g._id === group._id
            ? { ...g, ...data.group }
            : g
        )
      );

      toast.success('Group photo updated');
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Failed to update group photo'
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleLeave = async () => {
    if (!confirm('Leave this group?')) return;
    try {
      await api.delete(`/groups/${group._id}/leave`);
      await loadMyGroups();
      onClose();
      toast.success('Left the group');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to leave');
    }
  };

  const handleSearchUser = async (q) => {
    setSearchUser(q);
    if (q.length < 2) { setSearchResults([]); return; }
    try {
      const { data } = await api.get('/users/search', { params: { q } });
      setSearchResults(data.users);
    } catch { /* ignore */ }
  };

  const handleAddMember = async (userId) => {
    try {
      await api.post(`/groups/${group._id}/members`, { userId });
      await loadMyGroups();
      toast.success('Member added');
      setAddingUser(false);
      setSearchUser('');
      setSearchResults([]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add member');
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-700 flex items-center justify-between">
        <h3 className="font-semibold text-white">Group Info</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-white">
          <X size={18} />
        </button>
      </div>

      {/* Group avatar + name */}
      <div className="p-4 flex flex-col items-center gap-2 border-b border-gray-700">
        <div className="relative w-16 h-16">
          <div className="w-16 h-16 bg-gray-700 rounded-xl flex items-center justify-center overflow-hidden">
            {group.avatar ? (
              <img src={group.avatar} className="w-full h-full object-cover" alt="Group" />
            ) : (
              <span className="text-2xl font-bold text-gray-400">
                {group.name?.[0]?.toUpperCase()}
              </span>
            )}
          </div>

          {isGroupAdmin && (
            <>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleAvatarChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-2 -right-2 bg-brand-500 text-white p-1.5 rounded-full"
              >
                {uploadingAvatar ? '...' : <Camera size={14} />}
              </button>
            </>
          )}
        </div>
        <h4 className="text-lg font-bold text-white">{group.name}</h4>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          group.type === 'public' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
        }`}>
          {group.type}
        </span>
        {group.description && (
          <p className="text-sm text-gray-400 text-center">{group.description}</p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-700">
        {['info', 'members'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors capitalize ${
              tab === t
                ? 'text-brand-400 border-b-2 border-brand-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'info' && (
          <div className="p-4 space-y-3">
            <div className="bg-gray-700/50 rounded-lg p-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Members</span>
                <span className="text-gray-200">{group.members?.length || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Created by</span>
                <span className="text-gray-200">{group.createdBy?.username || 'Unknown'}</span>
              </div>
            </div>

            {/* Add member */}
            {(isGroupAdmin || isAdmin) && (
              <div>
                <button
                  onClick={() => setAddingUser((v) => !v)}
                  className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
                >
                  <UserPlus size={15} />
                  Add Member
                </button>
                {addingUser && (
                  <div className="mt-2">
                    <input
                      className="input-field text-sm"
                      placeholder="Search user..."
                      value={searchUser}
                      onChange={(e) => handleSearchUser(e.target.value)}
                    />
                    {searchResults.length > 0 && (
                      <div className="mt-1 bg-gray-700 rounded-lg overflow-hidden divide-y divide-gray-600">
                        {searchResults.map((u) => (
                          <button
                            key={u._id}
                            onClick={() => handleAddMember(u._id)}
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-600 text-sm text-left"
                          >
                            <Avatar user={u} size="xs" />
                            <span>{u.username}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleLeave}
              className="btn-danger w-full flex items-center justify-center gap-2 text-sm"
            >
              <UserMinus size={15} />
              Leave Group
            </button>
          </div>
        )}

        {tab === 'members' && (
          <GroupMembers
            group={group}
            isGroupAdmin={isGroupAdmin}
            onOpenUserProfile={onOpenUserProfile}
          />
        )}
      </div>
    </div>
  );
}
