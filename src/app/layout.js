import './globals.css';
import ServiceWorkerRegister from "./ServiceWorkerRegister";

export const metadata = {
  title: '回転型ペア成立ゲーム',
  description: 'ブラウザで遊べる4x4専用パズルゲーム',
  manifest: '/enmusubi_for_pwa/manifest.json',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
