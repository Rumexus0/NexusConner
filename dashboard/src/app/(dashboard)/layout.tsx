/**
 * Dashboard Route Group Layout
 * Bot yönetim paneli, admin, banned ve maintenance sayfalarını kapsar.
 * Müzik stüdyosundan tamamen ayrı layout deneyimi sağlar.
 * Auth ve DB paylaşımı root layout üzerinden otomatik olarak sağlanır.
 */
export const metadata = {
  title: "NexusConner | Sunucu Yönetim Paneli",
  description: "Discord bot ve sunucu yönetim merkezi",
};

export default function DashboardGroupLayout({ children }) {
  return children;
}
