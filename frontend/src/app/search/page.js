'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { VideoGrid } from '@/components/VideoCard';
import { searchAPI } from '@/lib/api';
import { useEffect } from 'react';

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchInput, setSearchInput] = useState(query);

  useEffect(() => {
    if (query) {
      setSearchInput(query);
      doSearch(query);
    }
  }, [query]);

  async function doSearch(q) {
    if (!q) return;
    setLoading(true);
    try {
      const { data } = await searchAPI.search({ q, type: 'video', limit: 20 });
      setResults(data.data || []);
    } catch (err) {
      console.error('Search failed', err);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (searchInput.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchInput.trim())}`);
    }
  }

  return (
    <div className="min-h-screen bg-yt-bg">
      <Navbar toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar isOpen={sidebarOpen} />
      
      <main className={`pt-14 transition-all duration-200 ${sidebarOpen ? 'mr-60' : 'mr-[72px]'}`}>
        <div className="max-w-[1200px] mx-auto px-6 py-4">
          {/* Search header */}
          <div className="mb-6">
            <form onSubmit={handleSubmit} className="max-w-[600px]">
              <div className="flex">
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="flex-1 h-10 bg-yt-bg border border-yt-border rounded-l-full px-4
                             focus:border-yt-blue focus:outline-none text-sm"
                  placeholder="بحث..."
                />
                <button
                  type="submit"
                  className="h-10 px-5 bg-yt-hover border border-l-0 border-yt-border rounded-r-full
                             hover:bg-yt-border"
                >
                  🔍
                </button>
              </div>
            </form>
          </div>

          {query && (
            <p className="text-sm text-yt-text-secondary mb-4">
              نتائج البحث عن: <span className="text-white font-medium">"{query}"</span>
            </p>
          )}

          <VideoGrid
            videos={results}
            loading={loading}
            emptyMessage={query ? 'لا توجد نتائج' : 'اكتب كلمة للبحث'}
          />
        </div>
      </main>
    </div>
  );
}
