import { Construction } from "lucide-react";

interface Props {
  title: string;
  description?: string;
}

export default function PageStub({ title, description }: Props) {
  return (
    <main className="flex h-full flex-col">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">{title}</h1>
        {description && (
          <p className="mt-0.5 text-xs text-zinc-500">{description}</p>
        )}
      </header>
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="flex max-w-md flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 ring-1 ring-amber-500/40">
            <Construction className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-200">Coming up</p>
            <p className="mt-1 text-xs text-zinc-500">
              This page is wired into the navigation but its content is built in a later step.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
