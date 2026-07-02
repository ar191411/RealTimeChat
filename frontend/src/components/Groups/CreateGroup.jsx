import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../common/Modal';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useChat } from '../../context/ChatContext';

export default function CreateGroup({ onClose }) {
  const { loadMyGroups, openChat } = useChat();
  const [form, setForm] = useState({ name: '', description: '', type: 'public' });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Group name is required');
    setLoading(true);
    try {
      const { data } = await api.post('/groups', form);
      await loadMyGroups();
      openChat('group', data.group._id, data.group);
      toast.success(`Group "${data.group.name}" created!`);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Create a Group" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-300 mb-1">Group Name *</label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            className="input-field w-full"
            placeholder="e.g. Backend Team"
            maxLength={100}
          />
        </div>
        <div>
          <label className="block text-sm text-gray-300 mb-1">Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            className="input-field w-full resize-none"
            rows={3}
            placeholder="What's this group about?"
            maxLength={500}
          />
        </div>
        <div>
          <label className="block text-sm text-gray-300 mb-1">Type</label>
          <select
            name="type"
            value={form.type}
            onChange={handleChange}
            className="input-field w-full"
          >
            <option value="public">Public — anyone can find and join</option>
            <option value="private">Private — invite only</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Creating…' : 'Create Group'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
