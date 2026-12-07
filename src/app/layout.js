import './globals.css';
import ServiceWorkerRegister from "./ServiceWorkerRegister";

const BASE_PATH =
  process.env.NODE_ENV === 'production'
    ? '/enmusubi_for_pwa'
    : '';

export const metadata = {
  title: '回転型ペア成立ゲーム',
  description: 'ブラウザで遊べる4x4専用パズルゲーム',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <head>
        <link
          rel="manifest"
          href={`${BASE_PATH}/manifest.json`}
        />
      </head>
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}