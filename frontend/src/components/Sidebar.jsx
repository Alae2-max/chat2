'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  HiHome,
  HiPlayCircle,
  HiFilm,
  HiClock,
  HiHeart,
  HiFire,
  HiMusicalNote,
  HiTrophy,
  HiShoppingBag,
  HiNewspaper,
} from 'react-icons/hi2';

const mainLinks = [
  { icon: HiHome, label: 'الرئيسية', href: '/' },
  { icon: HiPlayCircle, label: 'Shorts', href: '/shorts' },
  { icon: HiFilm, label: 'الاشتراكات', href: '/feed/subscriptions' },
];

const libraryLinks = [
  { icon: HiClock, label: 'السجل', href: '/feed/history' },
  { icon: HiHeart, label: 'المفضلة', href: '/feed/liked' },
  { icon: HiPlayCircle, label: 'فيديوهاتي', href: '/feed/my-videos' },
];

const exploreLinks = [
  { icon: HiFire, label: 'الأكثر رواجًا', href: '/trending' },
  { icon: HiMusicalNote, label: 'موسيقى', href: '/category/music' },
  { icon: HiTrophy, label: 'رياضة', href: '/category/sports' },
  { icon: HiShoppingBag, label: 'تسوق', href: '/category/shopping' },
  { icon: HiNewspaper, label: 'أخبار', href: '/category/news' },
];

export default function Sidebar({ isOpen }) {
  const pathname = usePathname();

  function SidebarLink({ href, icon: Icon, label }) {
    const isActive = pathname === href;
    
    return (
      <Link
        href={href}
        className={`flex items-center gap-4 px-3 py-2.5 rounded-xl transition-colors
          ${isActive 
            ? 'bg-yt-hover font-medium' 
            : 'hover:bg-yt-hover'
          }`}
      >
        <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-white' : 'text-yt-text-secondary'}`} />
        {isOpen && <span className="text-sm truncate">{label}</span>}
      </Link>
    );
  }

  return (
    <aside
      className={`fixed top-14 left-0 bottom-0 bg-yt-bg overflow-y-auto overflow-x-hidden
        transition-all duration-200 z-40
        ${isOpen ? 'w-60' : 'w-[72px]'}`}
    >
      <div className="p-2 flex flex-col gap-1">
        {/* Main */}
        {mainLinks.map((link) => (
          <SidebarLink key={link.href} {...link} />
        ))}
      </div>

      <hr className="border-yt-border mx-3 my-2" />

      {/* Library */}
      {isOpen && (
        <div className="px-3 py-1">
          <h3 className="text-sm font-medium text-yt-text-secondary px-3 mb-1">أنت</h3>
        </div>
      )}
      <div className="px-2 flex flex-col gap-1">
        {libraryLinks.map((link) => (
          <SidebarLink key={link.href} {...link} />
        ))}
      </div>

      <hr className="border-yt-border mx-3 my-2" />

      {/* Explore */}
      {isOpen && (
        <div className="px-3 py-1">
          <h3 className="text-sm font-medium text-yt-text-secondary px-3 mb-1">استكشاف</h3>
        </div>
      )}
      <div className="px-2 pb-4 flex flex-col gap-1">
        {exploreLinks.map((link) => (
          <SidebarLink key={link.href} {...link} />
        ))}
      </div>

      {/* Footer */}
      {isOpen && (
        <div className="px-5 pb-4">
          <p className="text-xs text-yt-text-secondary leading-relaxed">
            © 2026 YouClone — منصة مشاركة فيديو مفتوحة المصدر
          </p>
        </div>
      )}
    </aside>
  );
}
