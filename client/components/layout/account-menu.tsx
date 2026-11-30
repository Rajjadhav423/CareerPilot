"use client";

import Link from "next/link";
import { SignOutButton, useUser } from "@clerk/nextjs";
import { Bot, LogOut, Plug, Settings, UserRound } from "lucide-react";

import { ROUTES } from "@/lib/routes";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";

/** The signed-in person's avatar in the top bar: profile, settings, connections and sign out (Jira's account menu). */
export function AccountMenu() {
  const { user } = useUser();
  const name = user?.fullName || user?.primaryEmailAddress?.emailAddress || "Account";

  return (
    <DropdownMenu>
      <Tooltip content="Your account">
        <DropdownMenuTrigger asChild>
          <Button variant="subtle" size="icon" aria-label="Your account" className="rounded-full">
            <Avatar name={name} src={user?.imageUrl} size="sm" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex items-center gap-2 py-2">
          <Avatar name={name} src={user?.imageUrl} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground">{user?.fullName || "Your account"}</span>
            <span className="block truncate text-xs font-normal text-subtle">{user?.primaryEmailAddress?.emailAddress}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={ROUTES.profile}><UserRound /> Profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={ROUTES.settings}><Settings /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={ROUTES.connections}><Plug /> Connections</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={ROUTES.mcp}><Bot /> AI assistants</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <SignOutButton>
          <DropdownMenuItem><LogOut /> Sign out</DropdownMenuItem>
        </SignOutButton>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
