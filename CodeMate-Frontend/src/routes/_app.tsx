import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import "../workspace.css";

export const Route = createFileRoute("/_app")({
  component: AppShell,
});
