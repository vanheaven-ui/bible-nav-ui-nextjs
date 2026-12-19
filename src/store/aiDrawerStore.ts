import { create } from "zustand";
import type { AiActionRequest } from "@/lib/aiStream";

// Shared state for the AI drawer: open/close plus the structured context
// request fired by action buttons (verse panel, chapter header, drawer
// empty state). AiChat consumes actionRequest once per open.
interface AiDrawerState {
  isOpen: boolean;
  // Current page context so the drawer's empty state can offer the same
  // actions without prop drilling. Set/cleared by the chapter page.
  pageContext: { book: string; chapter: number; verse?: number } | null;
  actionRequest: AiActionRequest | null;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setPageContext: (ctx: { book: string; chapter: number; verse?: number } | null) => void;
  requestAction: (req: AiActionRequest) => void;
  clearActionRequest: () => void;
}

export const useAiDrawerStore = create<AiDrawerState>((set) => ({
  isOpen: false,
  pageContext: null,
  actionRequest: null,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),
  setPageContext: (pageContext) => set({ pageContext }),
  requestAction: (actionRequest) => set({ isOpen: true, actionRequest }),
  clearActionRequest: () => set({ actionRequest: null }),
}));
