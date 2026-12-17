"use client";

import dynamic from "next/dynamic";

// ssr:false must be set in a client module — the drawer is a fixed-position
// FAB with no SSR content, so skipping SSR is safe and keeps framer-motion
// out of every page's initial bundle.
export default dynamic(() => import("./AiChatDrawer"), { ssr: false });
