import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div className="flex items-center gap-6">
          <Link href="/entities" className="font-semibold">
            Entity Builder
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link href="/entities" className="hover:text-foreground">
              Entities
            </Link>
            <Link href="/input" className="hover:text-foreground">
              Input
            </Link>
            <Link href="/reports" className="hover:text-foreground">
              Reports
            </Link>
            {session.role === "admin" && (
              <Link href="/team" className="hover:text-foreground">
                Team
              </Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">{session.name}</span>
          <Badge variant="secondary">{session.role}</Badge>
          <form action={logoutAction}>
            <Button variant="ghost" size="sm" type="submit">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
