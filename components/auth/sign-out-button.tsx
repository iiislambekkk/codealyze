"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function SignOutButton({ variant = "button" }: { variant?: "button" | "menu" }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  const label = pending ? "Выходим…" : "Выйти";
  if (variant === "menu") return <DropdownMenuItem variant="destructive" onClick={signOut} disabled={pending}>{label}</DropdownMenuItem>;
  return <Button variant="outline" onClick={signOut} disabled={pending}>{label}</Button>;
}
