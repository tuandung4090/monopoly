import type { Metadata } from "next";
import { Lato, Geist_Mono } from "next/font/google";
import "./globals.css";

const lato = Lato({
  variable: "--font-lato",
  weight: ["300", "400", "700", "900"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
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
      className={`${lato.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)] transition-colors duration-300"
      >
        {children}
      </body>
    </html>
  );
}
