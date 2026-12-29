import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans-main",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport = {
  themeColor: "#090b11",
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://nexusconner.vercel.app";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "NexusConner | Discord Botu ve Sunucu Yönetim Platformu",
    template: "%s | NexusConner",
  },
  description:
    "NexusConner Discord sunucu güvenliği, moderasyon, kayıt, log, ekonomi ve müzik yönetim platformu. Tüm bot komutlarını inceleyin ve sunucunuzu tek panelden yönetin.",
  keywords: [
    "NexusConner",
    "NexusConner bot",
    "NexusMusic",
    "Discord botu",
    "Türkçe Discord botu",
    "Discord moderasyon botu",
    "Discord yönetim paneli",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: SITE_URL,
    siteName: "NexusConner",
    title: "NexusConner | Discord Botu ve Sunucu Yönetim Platformu",
    description:
      "Gelişmiş Discord moderasyon, koruma, log, kayıt, ekonomi ve müzik botu yönetim platformu.",
    images: [
      {
        url: "/logo_512.png",
        width: 512,
        height: 512,
        alt: "NexusConner",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "NexusConner | Discord Botu ve Sunucu Yönetim Platformu",
    description:
      "Gelişmiş Discord moderasyon, koruma, log, kayıt, ekonomi ve müzik botu yönetim platformu.",
    images: ["/logo_512.png"],
  },
  referrer: "no-referrer",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};


export default function RootLayout({ children }) {
  return (
    <html lang="tr" className="dark">
      <body className={`${plusJakarta.variable} font-sans antialiased bg-[#090a0f] text-[#eceef2]`}>
        <ToastProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

