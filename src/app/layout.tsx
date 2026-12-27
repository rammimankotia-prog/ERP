import type { Metadata, Viewport } from "next";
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

import Sidebar from "@/components/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { SidebarProvider } from "@/components/SidebarContext";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover", // Enables safe-area-inset for iPhone notch/Dynamic Island
};


export const metadata: Metadata = {
  title: "Godwin ERP | Hotel & Tour Management",
  description: "Advanced ERP system for Hotel Grand Godwin & Hotel Godwin Deluxe",
  icons: {
    icon: [
      { url: "/godwin_logo.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/godwin_logo_512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/godwin_logo.svg",
    apple: [
      { url: "/godwin_logo_512.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="dashboard-container">
        <ThemeProvider>
          <AuthProvider>
            <SidebarProvider>
              <Sidebar />
              <div className="app-shell-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
                <TopNavbar />
                <div className="app-scroll-region" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', WebkitOverflowScrolling: 'touch' }}>
                  {children}
                </div>
              </div>
            </SidebarProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
