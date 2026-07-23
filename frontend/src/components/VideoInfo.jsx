'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { HiHandThumbUp, HiHandThumbDown, HiShare, HiBookmark, HiEllipsisHorizontal, HiArrowDownTray } from 'react-icons/hi2';
import { formatNumber, timeAgo, formatDate } from '@/lib/utils';
import { subscriptionsAPI, likesAPI } from '@/lib/api';
import useAuthStore from '@/store/authStore';
import toast from 'react-hot-toast';

export default function VideoInfo({ video }) {
  const { user, isAuthenticated } = useAuthStore();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subCount, setSubCount] = useState(video?.channel_subs || 0);
  const [likeStatus, setLikeStatus] = useState(null);
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    if (isAuthenticated && video) {
      checkSubscription();
      checkLikeStatus();
    }
  }, [video, isAuthenticated]);

  async function checkSubscription() {
    try {
      const channelId = video?.channel_id;
      if (!channelId) return;
      const { data } = await subscriptionsAPI.status(channelId);
      setIsSubscribed(data?.data?.isSubscribed || false);
    } catch {}
  }

  async function checkLikeStatus() {
    try {
      const { data } = await likesAPI.status({ videoId: video?.id });
      setLikeStatus(data?.data?.liked || null);
    } catch {}
  }

  async function handleSubscribe() {
    if (!isAuthenticated) {
      toast.error('يرجى تسجيل الدخول أولاً');
      return;
    }
    try {
      if (isSubscribed) {
        await subscriptionsAPI.unsubscribe(video.channel_id);
        setSubCount((c) => Math.max(c - 1, 0));
        setIsSubscribed(false);
        toast.success('تم إلغاء الاشتراك');
      } else {
        await subscriptionsAPI.subscribe(video.channel_id);
        setSubCount((c) => c + 1);
        setIsSubscribed(true);
        toast.success('تم الاشتراك');
      }
    } catch (err) {
      toast.error('حدث خطأ');
    }
  }

  async function handleLike(type) {
    if (!isAuthenticated) {
      toast.error('يرجى تسجيل الدخول أولاً');
      return;
    }
    try {
      await likesAPI.toggle({ targetType: 'video', targetId: video.id, type });
      setLikeStatus(likeStatus === type ? null : type);
    } catch (err) {
      toast.error('حدث خطأ');
    }
  }

  if (!video) return null;

  return (
    <div className="mt-4">
      {/* Title */}
      <h1 className="text-xl font-bold mb-2">{video.title}</h1>

      {/* Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Channel info */}
        <div className="flex items-center gap-3">
          <Link href={`/channel/${video.channel_handle || '@channel'}`}>
            <div className="w-10 h-10 rounded-full bg-yt-hover overflow-hidden">
              <Image
                src={video.channel_avatar || '/placeholder-avatar.jpg'}
                alt={video.channel_name}
                width={40}
                height={40}
                className="object-cover"
              />
            </div>
          </Link>
          <div>
            <Link
              href={`/channel/${video.channel_handle || '@channel'}`}
              className="font-medium hover:underline"
            >
              {video.channel_name}
            </Link>
            <p className="text-xs text-yt-text-secondary">
              {formatNumber(subCount)} مشترك
            </p>
          </div>
          <button
            onClick={handleSubscribe}
            className={`ml-4 px-4 py-2 rounded-full text-sm font-medium transition-all
              ${isSubscribed
                ? 'bg-yt-hover hover:bg-yt-border text-white'
                : 'bg-white text-black hover:bg-gray-200'
              }`}
          >
            {isSubscribed ? 'مشترك ✓' : 'اشتراك'}
          </button>
        </div>

        {/* Like / Share */}
        <div className="flex items-center gap-2">
          {/* Like button */}
          <div className="flex items-center bg-yt-hover rounded-full overflow-hidden">
            <button
              onClick={() => handleLike('like')}
              className={`flex items-center gap-2 px-4 py-2.5 hover:bg-yt-border transition-colors rounded-l-full
                ${likeStatus === 'like' ? 'text-white' : ''}`}
            >
              <HiHandThumbUp className="w-5 h-5" />
              <span>{formatNumber(video.like_count)}</span>
            </button>
            <div className="w-px h-6 bg-yt-border" />
            <button
              onClick={() => handleLike('dislike')}
              className={`px-4 py-2.5 hover:bg-yt-border transition-colors rounded-r-full
                ${likeStatus === 'dislike' ? 'text-white' : ''}`}
            >
              <HiHandThumbDown className="w-5 h-5" />
            </button>
          </div>

          {/* Share */}
          <button className="flex items-center gap-2 px-4 py-2.5 bg-yt-hover hover:bg-yt-border rounded-full transition-colors">
            <HiShare className="w-5 h-5" />
            <span className="text-sm">مشاركة</span>
          </button>

          {/* Save */}
          <button className="flex items-center gap-2 px-4 py-2.5 bg-yt-hover hover:bg-yt-border rounded-full transition-colors">
            <HiBookmark className="w-5 h-5" />
            <span className="text-sm">حفظ</span>
          </button>

          {/* More */}
          <button className="p-2.5 hover:bg-yt-hover rounded-full transition-colors">
            <HiEllipsisHorizontal className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Description Box */}
      <div className="mt-4 bg-yt-hover rounded-xl p-3">
        <div className="flex items-center gap-2 text-sm mb-2">
          <span className="font-medium">{formatNumber(video.view_count)} مشاهدة</span>
          <span className="text-yt-text-secondary">{formatDate(video.published_at || video.created_at)}</span>
        </div>
        
        <div className={`text-sm whitespace-pre-wrap ${!showFullDesc ? 'line-clamp-3' : ''}`}>
          {video.description || 'لا يوجد وصف'}
        </div>

        {video.description && video.description.length > 150 && (
          <button
            onClick={() => setShowFullDesc(!showFullDesc)}
            className="text-sm font-medium mt-1 hover:underline"
          >
            {showFullDesc ? 'عرض أقل' : 'عرض المزيد'}
          </button>
        )}
      </div>

      {/* Comments count */}
      {video.comment_count > 0 && (
        <div className="mt-6 flex items-center gap-2 mb-4">
          <h3 className="text-lg font-semibold">{formatNumber(video.comment_count)} تعليق</h3>
        </div>
      )}
    </div>
  );
}
