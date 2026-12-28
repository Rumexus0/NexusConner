import { NextResponse } from 'next/server';
import { getCommandsData } from '@/lib/commands';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = getCommandsData();
  return NextResponse.json(data);
}
