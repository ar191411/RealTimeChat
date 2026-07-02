import { useState, useEffect } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { Shield, Copy, Check } from 'lucide-react';

export default function TOTPSetup({ onComplete }) {
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [token, setToken] = useState('');
  const [step, setStep] = useState('init'); // init | verify
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const { data } = await api.post('/auth/totp/init');
        setQrCode(data.qrCode);
        setSecret(data.secret);
        setStep('verify');
      } catch {
        toast.error('Failed to initialize 2FA');
      }
    };
    init();
  }, []);

  const copySecret = () => {
    navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const verifyAndEnable = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/totp/enable', { token });
      toast.success('Two-factor authentication enabled!');
      onComplete?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-brand-600/20 rounded-lg">
          <Shield className="text-brand-400" size={24} />
        </div>
        <div>
          <h3 className="font-semibold text-white">Two-Factor Authentication</h3>
          <p className="text-sm text-gray-400">Scan the QR code with your authenticator app</p>
        </div>
      </div>

      {qrCode && (
        <div className="flex flex-col items-center gap-4">
          <div className="p-2 bg-white rounded-xl">
            <img src={qrCode} alt="TOTP QR Code" className="w-48 h-48" />
          </div>

          <div className="w-full">
            <p className="text-xs text-gray-400 mb-2">Or enter manually:</p>
            <div className="flex items-center gap-2 bg-gray-700 rounded-lg p-2.5">
              <code className="text-sm text-brand-400 font-mono flex-1 break-all">{secret}</code>
              <button onClick={copySecret} className="text-gray-400 hover:text-white flex-shrink-0">
                {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
              </button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={verifyAndEnable} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">
            Enter 6-digit code from your app
          </label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            className="input-field text-center text-xl tracking-widest font-mono"
            placeholder="000000"
            value={token}
            onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={loading || token.length < 6}>
          {loading ? 'Verifying...' : 'Enable 2FA'}
        </button>
      </form>
    </div>
  );
}
