import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "P35 by td — Cờ Tỷ Phú Online",
  description:
    "P35 by td — Làm chủ cuộc chơi Cờ Tỷ Phú Online cùng bạn bè: Micro đàm thoại, Đấu giá, Giao dịch & Bản đồ địa danh.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-[#120d1d] text-white"
      >
        {children}
      </body>
    </html>
  );
}
