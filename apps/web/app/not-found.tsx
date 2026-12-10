import Link from 'next/link';

export default function NotFound() {
    return (
        <section className="glass mx-auto mt-10 flex max-w-md flex-col items-start gap-4 p-8">
            <p className="text-sm text-[var(--text-secondary)]">Error 404</p>
            <h1 className="text-2xl font-medium">This page is off course</h1>
            <p className="text-[var(--text-secondary)]">We couldn&apos;t find that page.</p>
            <Link href="/" className="btn-primary press rounded-xl px-6 py-3 font-medium text-white">
                Go to home
            </Link>
        </section>
    );
}