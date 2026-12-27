/**
 * Studio Route Group Layout
 * NexusMusic müzik stüdyosu sayfalarını kapsar.
 * Dashboard'dan tamamen ayrı layout deneyimi sağlar.
 * Auth ve DB paylaşımı root layout üzerinden otomatik olarak sağlanır.
 */
export const metadata = {
  title: "NexusMusic | Web Müzik Stüdyosu",
  description: "Spotify benzeri kesintisiz web müzik stüdyosu",
};

export default function StudioGroupLayout({ children }) {
  return children;
}
