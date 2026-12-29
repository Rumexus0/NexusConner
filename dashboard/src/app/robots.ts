import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://nexusconner.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/komutlar'],
        disallow: ['/api/', '/dashboard/', '/admin/', '/banned', '/maintenance'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
