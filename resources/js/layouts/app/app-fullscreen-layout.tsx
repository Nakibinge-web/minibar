import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    breadcrumbs?: unknown[];
};

export default function AppFullscreenLayout({ children }: Props) {
    return (
        <div className="min-h-screen w-full">
            <main className="h-full w-full p-6">
                {children}
            </main>
        </div>
    );
}
