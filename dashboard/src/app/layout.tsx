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

export const metadata = {
  title: "Nexus Platform | Sunucu ve Müzik Yönetimi",
  description: "NexusConner ve NexusMusic entegre yönetim platformu",
  referrer: "no-referrer",
  manifest: "/manifest.json",
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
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

