export default function Loading() {
    return (
        <div className="flex min-h-[50vh] items-center justify-center" role="status">
            <div aria-hidden="true" className="h-10 w-10 animate-pulse rounded-xl bg-[var(--accent)]" />
            <span className="sr-only">Loading</span>
        </div>
    );
}