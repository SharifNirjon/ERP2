import { redirect } from "next/navigation";
import { listUsers } from "@/lib/services/user-service";
import { getSession } from "@/lib/auth/session";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { RoleSelect } from "@/components/team/role-select";

export default async function TeamPage() {
  const session = await getSession();
  if (session?.role !== "admin") redirect("/entities");

  const users = await listUsers();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Team</h1>
        <p className="text-sm text-muted-foreground">Who has access, and what they can do.</p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                {user.name}
                {user.id === session.userId && (
                  <Badge variant="secondary" className="ml-2">
                    you
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">{user.email}</TableCell>
              <TableCell>
                <RoleSelect userId={user.id} role={user.role} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
