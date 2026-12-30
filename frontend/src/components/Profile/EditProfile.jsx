import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';
import { Camera, MessageCircle } from 'lucide-react';
import TOTPSetup from '../Auth/TOTPSetup';
import { DM_PRIVACY_OPTIONS } from '../../utils/constants';

export default function EditProfile() {
  const { user, updateUser } = useAuth();
  const { openChat, loadConversations } = useChat();
  const { onlineUsers } = useSocket();
  const navigate = useNavigate();

  const [friends, setFriends] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  useEffect(() => {
    const loadFriends = async () => {
      try {
        const { data } = await api.get('/users/me/friends');
        setFriends(data.friends || []);
      } catch (error) {
        console.error('Load friends error:', error);
        toast.error('Unable to load friends');
      } finally {
        setLoadingFriends(false);
      }
    };

    loadFriends();
  }, []);
  const [form, setForm] = useState({
    username: user?.username || '',
    bio: user?.bio || '',
    customStatus: user?.customStatus || '',
    status: user?.status || 'online',
    dmPrivacy: user?.dmPrivacy || 'everyone',
  });
  const [saving, setSaving] = useState(false);
  const [showTOTPSetup, setShowTOTPSetup] = useState(false);
  const avatarRef = useRef();

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const { data } = await api.put('/users/me/avatar', fd);
      updateUser(data.user);
      toast.success('Avatar updated');
    } catch (err) {
      console.log('Avatar upload error:', err.response?.data || err.message);
      toast.error(err.response?.data?.message || 'Failed to upload avatar');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/me', form);
      updateUser(data.user);
      toast.success('Profile saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDisableTOTP = async () => {
    if (!confirm('Disable two-factor authentication?')) return;
    try {
      await api.post('/auth/totp/disable');
      updateUser({ ...user, totpEnabled: false });
      toast.success('TOTP disabled');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed');
    }
  };

  return (
    <div className="max-w-lg mx-auto py-8 px-4">
      <h1 className="text-xl font-bold text-gray-100 mb-6">Edit Profile</h1>

      {/* Avatar */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative">
          <Avatar user={user} size="lg" />
          <button
            type="button"
            onClick={() => avatarRef.current?.click()}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 hover:opacity-100 transition-opacity"
          >
            <Camera size={20} className="text-white" />
          </button>
          <input type="file" accept="image/*" ref={avatarRef} className="hidden" onChange={handleAvatarChange} />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-200">{user?.username}</p>
          <p className="text-xs text-gray-400">{user?.email}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-300 mb-1">Username</label>
          <input name="username" value={form.username} onChange={handleChange} className="input-field w-full" maxLength={30} />
        </div>
        <div>
          <label className="block text-sm text-gray-300 mb-1">Bio</label>
          <textarea name="bio" value={form.bio} onChange={handleChange} className="input-field w-full resize-none" rows={3} maxLength={200} />
        </div>
        <div>
          <label className="block text-sm text-gray-300 mb-1">Custom Status</label>
          <input name="customStatus" value={form.customStatus} onChange={handleChange} className="input-field w-full" maxLength={100} placeholder="What's up?" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm text-gray-300 mb-1">Status</label>
            <select name="status" value={form.status} onChange={handleChange} className="input-field w-full">
              <option value="online">Online</option>
              <option value="idle">Idle</option>
              <option value="dnd">Do Not Disturb</option>
              <option value="offline">Appear Offline</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-300 mb-1">Who can DM me</label>
            <select name="dmPrivacy" value={form.dmPrivacy} onChange={handleChange} className="input-field w-full">
              {DM_PRIVACY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* TOTP */}
        <div className="rounded-lg bg-gray-700/40 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-200">Two-Factor Authentication</p>
              <p className="text-xs text-gray-400">{user?.totpEnabled ? 'Enabled' : 'Disabled'}</p>
            </div>
            {user?.totpEnabled ? (
              <button type="button" onClick={handleDisableTOTP} className="btn-danger text-xs px-3 py-1.5">
                Disable
              </button>
            ) : (
              <button type="button" onClick={() => setShowTOTPSetup(true)} className="btn-secondary text-xs px-3 py-1.5">
                Enable
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      

      {showTOTPSetup && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <TOTPSetup onComplete={() => setShowTOTPSetup(false)} onCancel={() => setShowTOTPSetup(false)} />
        </div>
      )}
    </div>
  );
}
