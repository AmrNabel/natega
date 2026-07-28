import './globals.css';

export const metadata = {
  title: 'نتيجة الثانوية العامة',
  description: 'ابحث عن نتيجتك بالاسم أو رقم الجلوس',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
