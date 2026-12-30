import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoginForm from '../components/Auth/LoginForm';
import TOTPVerify from '../components/Auth/TOTPVerify';

export default function LoginPage() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/chat';
  const [needsTOTP, setNeedsTOTP] = useState(false);
  const [loginData, setLoginData] = useState(null);

  if (isAuthenticated) return <Navigate to={from} replace />;

  return (
    <div className="min-h-full flex items-center justify-center px-4 bg-white">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-green-700 rounded-2xl mb-4">
            <svg className="w-9 h-9 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-green-700">ChatApp</h1>
          <p className="text-green-700 mt-1">Sign in to continue</p>
        </div>

        <div className="card p-8">
          {needsTOTP ? (
            <TOTPVerify loginData={loginData} />
          ) : (
            <LoginForm
              onNeedsTOTP={(data) => { setLoginData(data); setNeedsTOTP(true); }}
            />
          )}
        </div>

        <p className="text-center mt-6 text-green-700">
          Don't have an account?{' '}
          <Link to="/register" className="text-green-700 hover:text-brand-300 font-medium">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
