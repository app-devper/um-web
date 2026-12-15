"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { Button } from "@/components/ui/button";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { token, isLoading, restoreFailed, restoreSession } = useAuth();
  const router = useRouter();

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
        <Button onClick={restoreSession}>Try again</Button>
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
