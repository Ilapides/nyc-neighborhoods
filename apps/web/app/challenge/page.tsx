"use client";

import dynamic from "next/dynamic";
import { LoadingState } from "@/components/ui/StatusMessage";

const GameScreen = dynamic(() => import("@/components/game/GameScreen").then((m) => m.GameScreen), {
  ssr: false,
  loading: () => <LoadingState />,
});

export default function ChallengePage() {
  return <GameScreen mode="challenge" />;
}
