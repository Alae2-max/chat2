import './globals.css';
import { Toaster } from 'react-hot-toast';

export const metadata = {
  title: 'YouClone - منصة مشاركة الفيديو',
  description: 'منصة مشاركة فيديو مشابهة ليوتيوب - مبنية بـ Next.js',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="font-sans antialiased">
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: '#272727',
              color: '#f1f1f1',
              borderRadius: '12px',
              fontSize: '14px',
            },
          }}
        />
        {children}
      </body>
    </html>
  );
}
