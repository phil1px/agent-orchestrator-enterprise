export default function SettingsPage() {
  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">Settings</h1>
        <p className="text-[11px] text-zinc-500">
          Workspace preferences will live here in a later phase.
        </p>
      </header>
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm italic text-zinc-500">Nothing to configure yet.</p>
      </div>
    </main>
  );
}
