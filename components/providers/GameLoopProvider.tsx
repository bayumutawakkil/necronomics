'use client';

import { useGameLoop } from '@/lib/hooks/useGameLoop';

export function GameLoopProvider() {
  useGameLoop();
  return null;
}
