"use client";

import dynamic from "next/dynamic";
import { LoadingState } from "@/components/ui/StatusMessage";

const LearnScreen = dynamic(() => import("@/components/game/LearnScreen").then((m) => m.LearnScreen), {
  ssr: false,
  loading: () => <LoadingState />,
});

export default function LearnPage() {
  return <LearnScreen />;
}
