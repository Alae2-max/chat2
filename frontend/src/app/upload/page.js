'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { videosAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import { HiArrowUpTray, HiXMark } from 'react-icons/hi2';

export default function UploadPage() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  function handleFileChange(e) {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.size > 2 * 1024 * 1024 * 1024) {
        toast.error('حجم الملف كبير جدًا (الحد الأقصى 2GB)');
        return;
      }
      if (!selectedFile.type.startsWith('video/')) {
        toast.error('يرجى اختيار ملف فيديو');
        return;
      }
      setFile(selectedFile);
      // Auto-fill title from filename
      if (!title) {
        const name = selectedFile.name.replace(/\.[^/.]+$/, '');
        setTitle(name);
      }
    }
  }

  async function handleUpload() {
    if (!file || !title.trim()) {
      toast.error('العنوان والفيديو مطلوبان');
      return;
    }

    setUploading(true);
    setProgress(0);

    const formData = new FormData();
    formData.append('video', file);
    formData.append('title', title);
    formData.append('description', description);
    if (category) formData.append('category', category);
    formData.append('visibility', visibility);

    try {
      const { data } = await videosAPI.upload(formData, (event) => {
        const percent = Math.round((event.loaded * 100) / event.total);
        setProgress(percent);
      });

      toast.success('تم رفع الفيديو وجاري معالجته!');
      router.push(`/watch/${data.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'فشل الرفع');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="min-h-screen bg-yt-bg">
      <Navbar toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar isOpen={sidebarOpen} />
      
      <main className={`pt-14 transition-all duration-200 ${sidebarOpen ? 'mr-60' : 'mr-[72px]'}`}>
        <div className="max-w-2xl mx-auto px-6 py-8">
          <h1 className="text-2xl font-bold mb-8">رفع فيديو</h1>

          {/* File drop zone */}
          <div className="mb-6">
            {!file ? (
              <label className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-yt-border rounded-xl cursor-pointer
                                hover:border-yt-blue hover:bg-yt-hover/50 transition-all">
                <HiArrowUpTray className="w-12 h-12 text-yt-text-secondary mb-4" />
                <p className="text-lg font-medium mb-1">اسحب الفيديو هنا أو اضغط للاختيار</p>
                <p className="text-sm text-yt-text-secondary">الأنواع المدعومة: MP4, WebM, MOV, AVI (حتى 2GB)</p>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="bg-yt-hover rounded-xl p-4 flex items-center gap-4">
                <div className="w-16 h-10 bg-yt-border rounded-lg flex-shrink-0 flex items-center justify-center">
                  <span className="text-xs">{file.name.split('.').pop()?.toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <p className="text-xs text-yt-text-secondary">
                    {(file.size / (1024 * 1024)).toFixed(1)} MB
                  </p>
                </div>
                <button
                  onClick={() => setFile(null)}
                  className="p-1.5 hover:bg-yt-border rounded-full"
                >
                  <HiXMark className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Upload progress */}
          {uploading && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm">جاري الرفع...</span>
                <span className="text-sm font-medium">{progress}%</span>
              </div>
              <div className="h-2 bg-yt-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-yt-red transition-all duration-300 rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Form */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">العنوان *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder="أضف عنوانًا للفيديو"
                className="w-full bg-yt-hover border border-yt-border rounded-xl px-4 py-3
                           text-sm focus:border-yt-blue focus:outline-none"
              />
              <p className="text-xs text-yt-text-secondary mt-1">{title.length}/200</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">الوصف</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                maxLength={5000}
                placeholder="أضف وصفًا للفيديو"
                className="w-full bg-yt-hover border border-yt-border rounded-xl px-4 py-3
                           text-sm resize-none focus:border-yt-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">الفئة</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-yt-hover border border-yt-border rounded-xl px-4 py-3 text-sm"
              >
                <option value="">اختر فئة</option>
                <option value="موسيقى">موسيقى</option>
                <option value="رياضة">رياضة</option>
                <option value="ألعاب">ألعاب</option>
                <option value="أخبار">أخبار</option>
                <option value="برمجة">برمجة</option>
                <option value="تعليم">تعليم</option>
                <option value="كوميديا">كوميديا</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">الخصوصية</label>
              <div className="flex gap-2">
                {[
                  { value: 'public', label: 'عام' },
                  { value: 'unlisted', label: 'غير مدرج' },
                  { value: 'private', label: 'خاص' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVisibility(opt.value)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors
                      ${visibility === opt.value
                        ? 'bg-white text-black'
                        : 'bg-yt-hover hover:bg-yt-border'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleUpload}
              disabled={uploading || !file || !title.trim()}
              className="w-full py-3 bg-yt-red hover:bg-red-700 disabled:bg-yt-hover
                         disabled:text-yt-text-secondary rounded-xl font-medium transition-colors"
            >
              {uploading ? `جاري الرفع... ${progress}%` : 'رفع الفيديو'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
