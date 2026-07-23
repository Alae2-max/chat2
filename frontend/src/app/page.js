'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { VideoGrid } from '@/components/VideoCard';
import { videosAPI } from '@/lib/api';
import useAuthStore from '@/store/authStore';
import { usersAPI } from '@/lib/api';

const categories = [
  'الكل', 'موسيقى', 'رياضة', 'ألعاب', 'أخبار',
  'برمجة', 'طهي', 'كوميديا', 'تعليم', 'أفلام',
];

export default function HomePage() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeCategory, setActiveCategory] = useState('الكل');
  const { setUser, setLoading: setAuthLoading } = useAuthStore();

  useEffect(() => {
    checkAuth();
    loadVideos();
  }, [activeCategory]);

  async function checkAuth() {
    try {
      const token = localStorage.getItem('access_token');
      if (token) {
        const { data } = await usersAPI.me();
        if (data.data) setUser(data.data);
      }
    } catch {
      localStorage.removeItem('access_token');
    } finally {
      setAuthLoading(false);
    }
  }

  async function loadVideos() {
    setLoading(true);
    try {
      const params = {};
      if (activeCategory !== 'الكل') params.category = activeCategory;
      
      const { data } = await videosAPI.list(params);
      setVideos(data.data || []);
    } catch (err) {
      console.error('Failed to load videos', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-yt-bg">
      <Navbar toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar isOpen={sidebarOpen} />
      
      {/* Main content */}
      <main
        className={`pt-14 transition-all duration-200 ${sidebarOpen ? 'mr-60' : 'mr-[72px]'}`}
      >
        {/* Category pills */}
        <div className="sticky top-14 z-30 bg-yt-bg px-4 py-2.5">
          <div className="flex gap-2 overflow-x-auto scrollbar-hide">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
                  ${activeCategory === cat
                    ? 'bg-white text-black'
                    : 'bg-yt-hover hover:bg-yt-border text-white'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Video Grid */}
        <div className="px-4 pb-8">
          <VideoGrid videos={videos} loading={loading} emptyMessage="لا توجد فيديوهات متاحة حاليًا" />
        </div>
      </main>
    </div>
  );
}
