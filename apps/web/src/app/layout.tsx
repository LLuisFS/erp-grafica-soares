import type { Metadata } from 'next';
import React from 'react';
import { Providers } from '@/components/shared/providers';
import './globals.css';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
    title: 'ERP Gráfica Soares',
    description: 'Sistema de gestão gráfica — ERP Gráfica Soares',
    icons: {
        icon: [{ url: '/brand/logo-magenta.svg', type: 'image/svg+xml' }],
        shortcut: '/brand/logo-magenta.svg',
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="pt-BR" className={cn("font-sans", geist.variable)}>
            <body className="min-h-screen bg-background text-foreground antialiased">
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
