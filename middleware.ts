import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    })

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    // If environment variables are missing, skip middleware logic to avoid crash
    if (!supabaseUrl || !supabaseAnonKey) {
        return supabaseResponse;
    }

    const supabase = createServerClient(
        supabaseUrl,
        supabaseAnonKey,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
                    cookiesToSet.forEach(({ name, value, options }) => {
                        // Ensure cookie options are consistent
                        const cookieOptions = {
                            ...options,
                            path: '/',
                            sameSite: 'lax',
                            secure: process.env.NODE_ENV === 'production',
                        }
                        request.cookies.set(name, value)
                        supabaseResponse.cookies.set(name, value, cookieOptions)
                    })
                },
            },
        }
    )

    // IMPORTANT: Use getUser() for security, it validates the token with Supabase
    const {
        data: { user },
    } = await supabase.auth.getUser()

    // Public routes logic
    const isPublicRoute =
        request.nextUrl.pathname === '/' ||
        request.nextUrl.pathname.startsWith('/login') ||
        request.nextUrl.pathname.startsWith('/signup') ||
        request.nextUrl.pathname.startsWith('/forgot-password') ||
        request.nextUrl.pathname.startsWith('/reset-password') ||
        request.nextUrl.pathname.startsWith('/auth') ||
        // Cron da Vercel não tem sessão; a rota valida o CRON_SECRET
        request.nextUrl.pathname.startsWith('/api/cron/') ||
        request.nextUrl.pathname.startsWith('/rachas') ||
        request.nextUrl.pathname.startsWith('/campeonatos') ||
        request.nextUrl.pathname.startsWith('/festival') ||
        request.nextUrl.pathname.startsWith('/galeria') ||
        request.nextUrl.pathname.startsWith('/stats') ||
        request.nextUrl.pathname.startsWith('/rank') ||
        request.nextUrl.pathname.startsWith('/integrantes');

    // If no user and trying to access protected route
    if (!user && !isPublicRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
    }

    // Role-based protection for /admin
    if (user && request.nextUrl.pathname.startsWith('/admin')) {
        // Allow profile access for all users
        if (request.nextUrl.pathname.startsWith('/admin/perfil')) {
            return supabaseResponse
        }

        const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single()

        if (profile?.role !== 'admin' && profile?.role !== 'director') {
            const url = request.nextUrl.clone()
            url.pathname = '/'
            return NextResponse.redirect(url)
        }
    }

    return supabaseResponse
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * Feel free to modify this pattern to include more paths.
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
