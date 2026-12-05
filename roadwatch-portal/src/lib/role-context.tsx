import { createContext, useContext, useState, type ReactNode } from "react";

export type Role = "citizen" | "admin" | null;

interface RoleCtx {
  role: Role;
  setRole: (r: Role) => void;
  isAdmin: boolean;
  isAuthenticated: boolean;
}

const Ctx = createContext<RoleCtx>({
  role: null,
  setRole: () => {},
  isAdmin: false,
  isAuthenticated: false,
});

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>(null);
  return (
    <Ctx.Provider
      value={{ role, setRole, isAdmin: role === "admin", isAuthenticated: role !== null }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useRole() {
  return useContext(Ctx);
}
