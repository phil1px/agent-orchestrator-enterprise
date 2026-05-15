import Sidebar from "../components/Sidebar";

// Auth gate is added in M2 — for now this layout is open. Once /login lands,
// this becomes an async server component that reads the session cookie and
// redirects unauthenticated requests via `redirect('/login')`.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}
