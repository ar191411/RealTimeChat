import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { KeyRound } from 'lucide-react';

export default function TOTPVerify({ loginData }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(loginData.email, loginData.password, token);
      navigate('/chat');
      toast.success('Welcome back!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid TOTP code');
      setToken('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-brand-600/20 rounded-lg">
          <KeyRound className="text-brand-400" size={22} />
        </div>
        <div>
          <h3 className="font-semibold text-white">Two-Factor Authentication</h3>
          <p className="text-sm text-gray-400">Enter the code from your authenticator app</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoFocus
          className="input-field text-center text-2xl tracking-[0.5em] font-mono"
          placeholder="000000"
          value={token}
          onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <button
          type="submit"
          className="btn-primary w-full"
          disabled={loading || token.length < 6}
        >
          {loading ? 'Verifying...' : 'Verify & Sign In'}
        </button>
      </form>
    </div>
  );
}
