'use client';

import { redirect, useParams } from 'next/navigation';

export default function GuildIndexPage() {
  const params = useParams();
  redirect(`/dashboard/${params.guildId}/overview`);
}
