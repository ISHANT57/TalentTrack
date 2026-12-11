import { AppShell } from "@/components/AppShell";
import { SessionProvider } from "@/components/Session";
import { ToastProvider } from "@/components/Toast";
import { Workspace } from "@/components/Workspace";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <SessionProvider>
        <Workspace>
          <AppShell>{children}</AppShell>
        </Workspace>
      </SessionProvider>
    </ToastProvider>
  );
}
