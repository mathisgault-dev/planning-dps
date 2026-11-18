import { NextResponse } from 'next/server';
import { NOM_COOKIE } from '../../../lib/session';

export async function POST() {
  const reponse = NextResponse.json({ ok: true });
  reponse.cookies.set(NOM_COOKIE, '', { path: '/', maxAge: 0 });
  return reponse;
}
