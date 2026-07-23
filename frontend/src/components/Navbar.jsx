'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  HiMagnifyingGlass,
  HiVideoCamera,
  HiBell,
  HiUserCircle,
  HiBars3,
  HiMicrophone,
  HiArrowLeft,
} from 'react-icons/hi2';
import useAuthStore from '@/store/authStore';
import { searchAPI } from '@/lib/api';

export default function Navbar({ toggleSidebar }) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchRef = useRef(null);
  const debounceRef = useRef(null);

  // Close suggestions on click outside
  useEffect(() => {
    function handleClick(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
        setIsSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  async function handleSearchInput(value) {
    setSearchQuery(value);
    
    if (debounceRef.current) clearTimeout(debounceRef.current);
    
    if (value.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await searchAPI.suggestions(value);
        setSuggestions(data.data || []);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      }
    }, 300);
  }

  function handleSearch(e) {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSuggestions(false);
      setIsSearchFocused(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  }

  return (
    <nav className="fixed top-0 left-0 right-0 h-14 bg-yt-bg flex items-center justify-between px-4 z-50">
      {/* Left: Menu + Logo */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="p-2 hover:bg-yt-hover rounded-full transition-colors"
        >
          <HiBars3 className="w-6 h-6" />
        </button>
        
        <Link href="/" className="flex items-center gap-1">
          <span className="text-xl font-bold tracking-tight">
            <span className="text-white">You</span>
            <span className="text-yt-red">Clone</span>
          </span>
          <span className="text-[10px] text-yt-text-secondary -mt-1">MA</span>
        </Link>
      </div>

      {/* Center: Search Bar */}
      <div ref={searchRef} className="flex-1 max-w-[640px] mx-4 relative">
        <form onSubmit={handleSearch} className="flex">
          <div className="flex-1 flex items-center relative">
            {isSearchFocused && (
              <button
                type="button"
                onClick={() => { setIsSearchFocused(false); setSearchQuery(''); }}
                className="absolute left-2 p-1 hover:bg-yt-hover rounded-full"
              >
                <HiArrowLeft className="w-5 h-5" />
              </button>
            )}
            <input
              type="text"
              placeholder="بحث"
              value={searchQuery}
              onChange={(e) => handleSearchInput(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              className="w-full h-10 bg-yt-bg border border-yt-border rounded-l-full px-4 text-sm
                         focus:border-yt-blue focus:outline-none text-white
                         placeholder:text-yt-text-secondary"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-5 bg-yt-hover border border-l-0 border-yt-border rounded-r-full
                       hover:bg-yt-border transition-colors"
          >
            <HiMagnifyingGlass className="w-5 h-5" />
          </button>
        </form>

        {/* Suggestions dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-12 left-0 right-0 bg-yt-surface border border-yt-border rounded-xl shadow-2xl overflow-hidden z-50">
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => {
                  setSearchQuery(s);
                  setShowSuggestions(false);
                  router.push(`/search?q=${encodeURIComponent(s)}`);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-yt-hover text-sm text-left"
              >
                <HiMagnifyingGlass className="w-4 h-4 text-yt-text-secondary flex-shrink-0" />
                <span className="truncate">{s}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1">
        {isAuthenticated ? (
          <>
            <Link
              href="/upload"
              className="p-2 hover:bg-yt-hover rounded-full transition-colors"
              title="رفع فيديو"
            >
              <HiVideoCamera className="w-6 h-6" />
            </Link>
            <button className="p-2 hover:bg-yt-hover rounded-full transition-colors relative">
              <HiBell className="w-6 h-6" />
              <span className="absolute top-1 right-1 w-4 h-4 bg-yt-red rounded-full text-[10px] flex items-center justify-center">
                3
              </span>
            </button>
            <button className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center ml-2">
              <span className="text-sm font-semibold">
                {user?.display_name?.[0] || 'U'}
              </span>
            </button>
          </>
        ) : (
          <Link
            href="/auth/login"
            className="flex items-center gap-2 px-4 py-2 border border-yt-border rounded-full
                       hover:bg-yt-blue hover:border-yt-blue transition-all text-sm font-medium"
          >
            <HiUserCircle className="w-5 h-5" />
            تسجيل الدخول
          </Link>
        )}
      </div>
    </nav>
  );
}
