'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import VideoPlayer from '@/components/VideoPlayer';
import VideoInfo from '@/components/VideoInfo';
import CommentsSection from '@/components/CommentsSection';
import { VideoGrid } from '@/components/VideoCard';
import { videosAPI } from '@/lib/api';

export default function WatchPage() {
  const params = useParams();
  const { id } = params;
  const [video, setVideo] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (id) loadVideo();
  }, [id]);

  async function loadVideo() {
    try {
      const [videoRes, relatedRes] = await Promise.all([
        videosAPI.get(id),
        videosAPI.related(id),
      ]);
      setVideo(videoRes.data.data);
      setRelated(relatedRes.data.data || []);
    } catch (err) {
      console.error('Failed to load video', err);
    } finally {
      setLoading(false);
    }
  }

  // Video.js options based on HLS
  const playerOptions = video?.hls_url
    ? {
        sources: [{ src: video.hls_url, type: 'application/x-mpegURL' }],
        poster: video.thumbnail_url,
      }
    : null;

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

  if (!video) {
    return (
      <div className="min-h-screen bg-yt-bg">
        <Navbar toggleSidebar={() => {}} />
        <div className="pt-14 flex flex-col items-center justify-center h-[80vh]">
          <p className="text-xl text-yt-text-secondary">الفيديو غير موجود</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-yt-bg">
      <Navbar toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      
      <div
        className={`pt-14 transition-all duration-200 flex gap-0
          ${sidebarOpen ? 'mr-60' : 'mr-[72px]'}`}
      >
        {/* Main column */}
        <div className="flex-1 min-w-0 px-6 py-4 max-w-[1280px]">
          {playerOptions && <VideoPlayer options={playerOptions} />}
          
          <VideoInfo video={video} />
          <CommentsSection videoId={video.id} />
        </div>

        {/* Related videos sidebar */}
        <div className="w-[400px] flex-shrink-0 px-2 py-4 hidden xl:block">
          <VideoGrid videos={related} emptyMessage="لا توجد فيديوهات مقترحة" />
        </div>
      </div>
    </div>
  );
}
