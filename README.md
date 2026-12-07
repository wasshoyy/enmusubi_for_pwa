# 縁結び for PWA

## 概要

「縁結び」は、Webブラウザ上で動作するWebアプリケーションです。

Next.jsを使用して開発しており、スマートフォンからの利用を想定したPWA（Progressive Web App）に対応しています。

Service Workerによるキャッシュ機能を備えており、一度アプリを読み込んだ後は、ネットワークに接続できない環境でも利用できるように設計しています。

## 主な技術

- [Next.js](https://nextjs.org/)
- [React](https://react.dev/)
- JavaScript
- PWA
  - Web App Manifest
  - Service Worker

## ディレクトリ構成

```text
.
├── data/                       # アプリケーションのデータ（Git管理対象外）
├── public/
│   ├── icons/                  # アプリアイコン
│   ├── offline.html             # オフライン時に表示するページ
│   └── sw.js                    # Service Worker
├── src/
│   └── app/
│       ├── ServiceWorkerRegister.js  # Service Workerの登録
│       ├── globals.css               # グローバルCSS
│       ├── layout.js                 # アプリケーション共通レイアウト
│       ├── manifest.json             # PWA設定
│       ├── page.js                   # メインページ
│       └── solver.js                 # 解答処理
├── next.config.js               # Next.js設定
├── package.json                 # パッケージ・スクリプト定義
└── package-lock.json            # 依存パッケージのバージョン管理
```

## 開発環境

### 必要なもの

- Node.js
- npm

### セットアップ

リポジトリを取得します。

```bash
git clone <リポジトリのURL>
cd <リポジトリ名>
```

依存パッケージをインストールします。

```bash
npm install
```

### 開発サーバーの起動

```bash
npm run dev
```

ブラウザで以下にアクセスします。

```text
http://localhost:3000
```

### ビルド

```bash
npm run build
```

現在のNext.js設定では静的エクスポートを使用しており、ビルド結果は `out/` ディレクトリに出力されます。

## PWA・オフライン対応

本アプリはPWAに対応しています。

### Service Worker

`public/sw.js` にService Workerを実装しています。

主な役割は以下のとおりです。

- アプリのページやオフライン用ページのキャッシュ
- Next.jsの静的ファイルのキャッシュ
- ネットワークに接続できない場合のキャッシュからの応答

### インストール

対応ブラウザからホーム画面に追加することで、アプリのように起動できます。

### オフライン利用

初回アクセス時にはインターネット接続が必要です。

一度アプリを読み込んで必要なファイルがキャッシュされると、ネットワークに接続できない環境でも利用できます。

ただし、ブラウザによるキャッシュの削除やストレージの消去などによって、オフラインで利用できなくなる場合があります。

## デプロイ

本アプリはNext.jsの静的エクスポートを利用しているため、静的ファイルを配信できるホスティングサービスにデプロイできます。

GitHub Pagesへの公開を想定しています。

GitHub Pagesでは、GitHub Actionsを利用してビルドし、生成された `out/` ディレクトリの内容を公開します。

## Git管理について

以下のファイル・ディレクトリはGit管理対象外としています。

- `node_modules/`：依存パッケージ
- `.next/`：Next.jsのビルド関連ファイル
- `data/`：アプリケーションのデータ
- `.env`：環境変数

依存パッケージは `package.json` と `package-lock.json` をもとにインストールしてください。

## 権利関係・免責事項

本アプリは、第36回全国高等専門学校プログラミングコンテスト（2025年）の競技部門で使用された競技ルールを参考に、独自に開発したものです。

本アプリは大会の公式アプリではなく、大会主催者および関係団体による公認・提供・運営を受けたものではありません。

大会名および競技に関する名称は、参考対象を示す目的で使用しています。
