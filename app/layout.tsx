import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Lotus | فضای آرام من",
  description: "فضایی شخصی، آرام و ساده برای خاطرات، برنامه‌ها و همراه هوشمند.",
  applicationName: "Lotus",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Lotus" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#c8568f" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}