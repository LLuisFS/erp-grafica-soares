import { NextResponse, type NextRequest } from 'next/server';

const AUTH_COOKIE_NAME = 'erp_grafica_soares_auth';

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const isAuthenticated = request.cookies.get(AUTH_COOKIE_NAME)?.value === '1';

    const isLoginRoute = pathname === '/login';
    const isPublicRoute =
        pathname.startsWith('/upload/') ||
        pathname.startsWith('/proposta/') ||
        pathname.startsWith('/aprovacao/');

    if (isPublicRoute) {
        return NextResponse.next();
    }

    if (!isAuthenticated && !isLoginRoute) {
        const loginUrl = new URL('/login', request.url);
        if (pathname !== '/') {
            loginUrl.searchParams.set('next', pathname);
        }
        return NextResponse.redirect(loginUrl);
    }

    if (isAuthenticated && isLoginRoute) {
        return NextResponse.redirect(new URL('/', request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};