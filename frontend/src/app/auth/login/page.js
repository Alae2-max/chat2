'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { authAPI, usersAPI } from '@/lib/api';
import useAuthStore from '@/store/authStore';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);

    try {
      if (isRegister) {
        const { data } = await authAPI.register({
          email,
          username,
          displayName,
          password,
        });
        login(data.data.user, data.data.accessToken);
        toast.success('تم إنشاء الحساب بنجاح!');
        router.push('/');
      } else {
        const { data } = await authAPI.login({ email, password });
        login(data.data.user, data.data.accessToken);
        toast.success('تم تسجيل الدخول!');
        router.push('/');
      }
    } catch (err) {
      const message = err.response?.data?.error?.message || 'حدث خطأ';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-yt-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link href="/" className="flex items-center justify-center gap-1 mb-8">
          <span className="text-3xl font-bold">
            <span className="text-white">You</span>
            <span className="text-yt-red">Clone</span>
          </span>
        </Link>

        <div className="bg-yt-surface border border-yt-border rounded-2xl p-8">
          <h1 className="text-2xl font-bold mb-2 text-center">
            {isRegister ? 'إنشاء حساب' : 'تسجيل الدخول'}
          </h1>
          <p className="text-sm text-yt-text-secondary text-center mb-6">
            {isRegister ? 'أنشئ حسابك للمتابعة' : 'للمتابعة إلى YouClone'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">الاسم</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-yt-bg border border-yt-border rounded-lg px-4 py-3
                               text-sm focus:border-yt-blue focus:outline-none"
                    placeholder="الاسم الكامل"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">اسم المستخدم</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-yt-bg border border-yt-border rounded-lg px-4 py-3
                               text-sm focus:border-yt-blue focus:outline-none"
                    placeholder="username"
                    required
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">البريد الإلكتروني</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-yt-bg border border-yt-border rounded-lg px-4 py-3
                           text-sm focus:border-yt-blue focus:outline-none"
                placeholder="email@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">كلمة المرور</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-yt-bg border border-yt-border rounded-lg px-4 py-3
                           text-sm focus:border-yt-blue focus:outline-none"
                placeholder={isRegister ? '8 أحرف على الأقل' : 'كلمة المرور'}
                required
                minLength={isRegister ? 8 : 1}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-yt-red hover:bg-red-700 disabled:bg-yt-hover
                         rounded-full font-medium transition-colors mt-2"
            >
              {loading ? 'جاري التحميل...' : isRegister ? 'إنشاء حساب' : 'تسجيل الدخول'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-sm text-yt-blue hover:underline"
            >
              {isRegister ? 'لديك حساب بالفعل؟ سجل الدخول' : 'ليس لديك حساب؟ أنشئ واحدًا'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
