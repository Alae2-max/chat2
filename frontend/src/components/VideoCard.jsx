'use client';

import Link from 'next/link';
import Image from 'next/image';
import { formatNumber, formatDuration, timeAgo } from '@/lib/utils';

export default function VideoCard({ video, size = 'normal' }) {
  if (!video) return null;

  const thumbnailUrl = video.thumbnail_url || '/placeholder-thumb.jpg';
  const channelAvatar = video.channel_avatar || '/placeholder-avatar.jpg';

  return (
    <div className="video-card group cursor-pointer">
      {/* Thumbnail */}
      <Link href={`/watch/${video.id}`} className="block relative">
        <div className="video-thumbnail relative aspect-video bg-yt-hover rounded-xl overflow-hidden">
          <Image
            src={thumbnailUrl}
            alt={video.title}
            fill
            className="object-cover"
            sizes={size === 'large' ? '400px' : '300px'}
          />
          {/* Duration badge */}
          {video.duration > 0 && (
            <span className="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-xs font-medium px-1.5 py-0.5 rounded-md">
              {formatDuration(video.duration)}
            </span>
          )}
          {/* Watch later overlay */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        </div>
      </Link>

      {/* Info */}
      <div className="flex gap-3 mt-3 px-1">
        {/* Channel avatar */}
        <Link href={`/channel/${video.channel_handle || '@channel'}`} className="flex-shrink-0">
          <div className="w-9 h-9 rounded-full bg-yt-hover overflow-hidden">
            <Image
              src={channelAvatar}
              alt={video.channel_name || 'Channel'}
              width={36}
              height={36}
              className="object-cover"
            />
          </div>
        </Link>

        {/* Text info */}
        <div className="flex-1 min-w-0">
          <Link href={`/watch/${video.id}`}>
            <h3 className="text-sm font-medium line-clamp-2 leading-5 mb-1 group-hover:text-white/90">
              {video.title}
            </h3>
          </Link>
          
          <Link
            href={`/channel/${video.channel_handle || '@channel'}`}
            className="text-xs text-yt-text-secondary hover:text-white transition-colors line-clamp-1"
          >
            {video.channel_name}
          </Link>

          <div className="flex items-center gap-1 text-xs text-yt-text-secondary mt-0.5">
            <span>{formatNumber(video.view_count)} مشاهدة</span>
            <span>•</span>
            <span>{timeAgo(video.published_at || video.created_at)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Grid Container ──────────────────────────────
export function VideoGrid({ videos, loading = false, emptyMessage = 'لا توجد فيديوهات' }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="aspect-video bg-yt-hover rounded-xl" />
            <div className="flex gap-3 mt-3">
              <div className="w-9 h-9 rounded-full bg-yt-hover" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-yt-hover rounded w-3/4" />
                <div className="h-3 bg-yt-hover rounded w-1/2" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!videos || videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-yt-text-secondary">
        <p className="text-lg">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {videos.map((video) => (
        <VideoCard key={video.id} video={video} />
      ))}
    </div>
  );
}
