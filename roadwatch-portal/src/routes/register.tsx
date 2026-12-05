import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Shield, User, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRole } from "@/lib/role-context";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [{ title: "Register | RoadWatch" }],
  }),
  component: RegisterPage,
});

const DEPARTMENTS = ["PWD (B&R)", "Municipal Corporation Patiala", "Public Health Engineering"];

function RegisterPage() {
  const { setRole } = useRole();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"citizen" | "official">("citizen");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setRole(tab === "official" ? "admin" : "citizen");
    toast.success(
      tab === "official" ? "Government official account created" : "Citizen account created",
    );
    navigate({ to: "/" });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 lg:px-6">
      <Card className="shadow-card">
        <CardHeader className="items-center text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary-soft text-primary">
            <UserPlus className="h-6 w-6" />
          </span>
          <h1 className="mt-2 text-xl font-bold">Create your RoadWatch account</h1>
          <p className="text-sm text-muted-foreground">
            Register as a citizen, or as a Municipal Corporation Patiala / PWD (B&amp;R) official.
          </p>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={(v) => setTab(v as "citizen" | "official")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="citizen">
                <User className="mr-1.5 h-3.5 w-3.5" /> Citizen
              </TabsTrigger>
              <TabsTrigger value="official">
                <Shield className="mr-1.5 h-3.5 w-3.5" /> Government official
              </TabsTrigger>
            </TabsList>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" required placeholder="Your name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">{tab === "official" ? "Official email" : "Email"}</Label>
                <Input id="email" type="email" required placeholder="you@example.com" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" required placeholder="••••••••" />
              </div>

              {tab === "official" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="department">Department</Label>
                    <Select defaultValue={DEPARTMENTS[0]}>
                      <SelectTrigger id="department">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEPARTMENTS.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="empId">Employee / Govt ID</Label>
                    <Input id="empId" required placeholder="MCP-EMP-00123" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="code">Official registration code</Label>
                    <Input id="code" required placeholder="Issued by MC Patiala IT admin" />
                  </div>
                </>
              )}

              <Button type="submit" className="w-full">
                {tab === "official" ? "Register as official" : "Create citizen account"}
              </Button>
            </form>

            <TabsContent value="citizen" />
            <TabsContent value="official" />
          </Tabs>

          <p className="mt-4 rounded border border-dashed border-border bg-surface p-2.5 text-xs text-muted-foreground">
            Prototype mode: this portal isn&rsquo;t connected to a live account system yet, so
            registration signs you in directly with the selected access level.
          </p>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Log in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
