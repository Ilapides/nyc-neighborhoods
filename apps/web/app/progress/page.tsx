"use client";

import dynamic from "next/dynamic";
import { LoadingState } from "@/components/ui/StatusMessage";

const ProgressScreen = dynamic(() => import("@/components/progress/ProgressScreen").then((m) => m.ProgressScreen), {
  ssr: false,
  loading: () => <LoadingState />,
});

export default function ProgressPage() {
  return <ProgressScreen />;
}
