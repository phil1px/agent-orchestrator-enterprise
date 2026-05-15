import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Sidebar from "../components/Sidebar";
import { ToastProvider } from "../components/Toast";

const SESSION_COOKIE = "session";

// Server-side auth gate. Reads the demo session cookie set by /login; missing
// or empty → redirect to /login. Single source of truth for "is the user
// signed in?" — every page under (app) is automatically gated.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const session = cookieStore.get(SESSION_COOKIE)?.value;
  if (!session) {
    redirect("/login");
  }

  return (
    <ToastProvider>
      <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </div>
    </ToastProvider>
  );
}
