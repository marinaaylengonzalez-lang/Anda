import { NextResponse, type NextRequest } from 'next/server'
import { supabaseServidor } from '@/lib/supabase'

/** Recibe el enlace de confirmación o de recuperación de Supabase y abre la sesión. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'
  const destino = next.startsWith('/') && !next.startsWith('//') ? next : '/'
  if (code) {
    const sb = await supabaseServidor()
    const { error } = await sb.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(destino, origin))
  }
  return NextResponse.redirect(new URL('/login?error=enlace', origin))
}
