import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { authAPI } from '../../services/api';
import { Button } from '../Common/Button';
import { Input } from '../Common/Input';

export default function ForgotPasswordForm({ onBack, onSuccess }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await authAPI.forgotPassword({ email });
      setMessage(response.data.message || 'Link reset password telah dikirim ke email Anda');
      if (onSuccess) {
        setTimeout(() => {
          onSuccess();
        }, 2000);
      }
    } catch (error) {
      setMessage(error.response?.data?.error || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-6 mt-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </button>
        <h1>Pulihkan kata sandi</h1>
        <p className="text-xs text-slate-500 mt-1">
          Masukkan email terdaftar Anda untuk menerima tautan pemulihan kata sandi.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        {message && (
          <div className={`p-3 rounded-lg ${
            message.includes('dikirim') 
              ? 'bg-green-50 text-green-800' 
              : 'bg-red-50 text-red-800'
          }`}>
            {message}
          </div>
        )}

        <Button
          type="submit"
          disabled={loading}
          className="w-full"
        >
          {loading ? 'Mengirim...' : 'Kirim Link Reset Password'}
        </Button>
      </form>
    </div>
  );
}

