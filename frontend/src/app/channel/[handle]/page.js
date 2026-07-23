'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { VideoGrid } from '@/components/VideoCard';
import { channelsAPI, subscriptionsAPI } from '@/lib/api';
import { formatNumber, formatDate } from '@/lib/utils';
import useAuthStore from '@/store/authStore';
import toast from 'react-hot-toast';

export default function ChannelPage() {
  const params = useParams();
  const { handle } = params;
  const { user, isAuthenticated } = useAuthStore();
  const [channel, setChannel] = useState(null);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (handle) loadChannel();
  }, [handle]);

  async function loadChannel() {
    try {
      const [channelRes, videosRes] = await Promise.all([
        channelsAPI.get(handle),
        channelsAPI.videos(handle),
      ]);
      setChannel(channelRes.data.data);
      setVideos(videosRes.data.data || []);

      if (isAuthenticated && channelRes.data.data) {
        const { data } = await subscriptionsAPI.status(channelRes.data.data.id);
        setIsSubscribed(data?.data?.isSubscribed || false);
      }
    } catch (err) {
      console.error('Failed to load channel', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubscribe() {
    if (!isAuthenticated) {
      toast.error('يرجى تسجيل الدخول');
      return;
    }
    try {
      if (isSubscribed) {
        await subscriptionsAPI.unsubscribe(channel.id);
        setIsSubscribed(false);
        channel.subscriber_count = Math.max((channel.subscriber_count || 1) - 1, 0);
        toast.success('تم إلغاء الاشتراك');
      } else {
        await subscriptionsAPI.subscribe(channel.id);
        setIsSubscribed(true);
        channel.subscriber_count = (channel.subscriber_count || 0) + 1;
        toast.success('تم الاشتراك');
      }
    } catch {
      toast.error('حدث خطأ');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-yt-bg">
        <Navbar toggleSidebar={() => {}} />
        <div className="pt-14 flex items-center justify-center h-[80vh]">
          <div className="animate-spin w-8 h-8 border-2 border-white border-t-transparent rounded-full" />
        </div>
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="min-h-screen bg-yt-bg">
        <Navbar toggleSidebar={() => {}} />
        <div className="pt-14 flex items-center justify-center h-[80vh]">
          <p className="text-xl text-yt-text-secondary">القناة غير موجودة</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-yt-bg">
      <Navbar toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar isOpen={sidebarOpen} />
      
      <main className={`pt-14 transition-all duration-200 ${sidebarOpen ? 'mr-60' : 'mr-[72px]'}`}>
        {/* Banner */}
        <div className="h-48 bg-gradient-to-r from-purple-800 to-blue-900 relative">
          {channel.banner_url && (
            <Image
              src={channel.banner_url}
              alt="Banner"
              fill
              className="object-cover"
            />
          )}
        </div>

        {/* Channel header */}
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="flex items-start gap-6 -mt-8 mb-6">
            <div className="w-20 h-20 rounded-full bg-yt-hover border-4 border-yt-bg overflow-hidden flex-shrink-0">
              <Image
                src={channel.avatar_url || '/placeholder-avatar.jpg'}
                alt={channel.name}
                width={80}
                height={80}
                className="object-cover"
              />
            </div>
            <div className="flex-1 pt-3">
              <h1 className="text-2xl font-bold">{channel.name}</h1>
              <div className="flex items-center gap-2 text-sm text-yt-text-secondary mt-1">
                <span>@{channel.handle}</span>
                <span>•</span>
                <span>{formatNumber(channel.subscriber_count)} مشترك</span>
                <span>•</span>
                <span>{formatNumber(channel.video_count)} فيديو</span>
              </div>
              {channel.description && (
                <p className="text-sm mt-2 text-yt-text-secondary line-clamp-2">
                  {channel.description}
                </p>
              )}
              <button
                onClick={handleSubscribe}
                className={`mt-3 px-5 py-2 rounded-full text-sm font-medium
                  ${isSubscribed
                    ? 'bg-yt-hover hover:bg-yt-border'
                    : 'bg-white text-black hover:bg-gray-200'
                  }`}
              >
                {isSubscribed ? 'مشترك ✓' : 'اشتراك'}
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-6 border-b border-yt-border pb-3 mb-6">
            {['الفيديوهات', 'قوائم التشغيل', 'نبذة'].map((tab) => (
              <button
                key={tab}
                className="text-sm font-medium pb-3 -mb-3 border-b-2 border-white"
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Videos */}
          <VideoGrid videos={videos} loading={false} emptyMessage="لا توجد فيديوهات" />
        </div>
      </main>
    </div>
  );
}
