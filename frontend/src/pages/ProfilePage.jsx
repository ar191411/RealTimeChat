import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import EditProfile from '../components/Profile/EditProfile';

export default function ProfilePage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-full bg-gray-900">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft size={18} />
          Back
        </button>
        <EditProfile />
      </div>
    </div>
  );
}
