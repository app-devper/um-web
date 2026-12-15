"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { Button } from "@/components/ui/button";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { token, isLoading, restoreFailed, restoreSession, logout } = useAuth();
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    setRetrying(true);
    await restoreSession();
    setRetrying(false);
  };

  useEffect(() => {
    if (!isLoading && !token && !restoreFailed) {
      router.replace("/login");
    }
  }, [token, isLoading, restoreFailed, router]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!token && restoreFailed) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
        <p className="text-sm text-muted-foreground">Could not reach the server. You are still signed in.</p>
        <div className="flex gap-2">
          <Button onClick={handleRetry} disabled={retrying}>{retrying ? "Trying..." : "Try again"}</Button>
          <Button variant="outline" onClick={logout}>Sign out</Button>
        </div>
      </div>
    );
  }

  if (!token) return null;

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </div>
  );
}
