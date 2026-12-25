"use client";

import React, { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useAiDrawerStore } from "@/store/aiDrawerStore";

// Chat content (react-markdown, streamed /api/ai) only mounts when the drawer opens —
// code-split it so it never ships in the initial bundle.
const AIChat = dynamic(() => import("./AiChat"));

const AIChatDrawer: React.FC = () => {
  const isOpen = useAiDrawerStore((s) => s.isOpen);
  const toggle = useAiDrawerStore((s) => s.toggle);
  const close = useAiDrawerStore((s) => s.close);
  const [constraints, setConstraints] = useState({
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  });
  const drawerRef = useRef<HTMLDivElement>(null);

  // Update drag constraints based on viewport size and drawer size
  const updateConstraints = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const drawerWidth = drawerRef.current?.offsetWidth || 0;
    const drawerHeight = drawerRef.current?.offsetHeight || 0;

    setConstraints({
      top: 0,
      left: 0,
      right: width - drawerWidth,
      bottom: height - drawerHeight,
    });
  };

  useEffect(() => {
    updateConstraints();
    window.addEventListener("resize", updateConstraints);
    return () => window.removeEventListener("resize", updateConstraints);
  }, [drawerRef.current?.offsetWidth, drawerRef.current?.offsetHeight]);

  return (
    <>
      {/* Floating Button with Tooltip */}
      <div className="fixed bottom-20 right-8 z-50 group">
        <button
          onClick={toggle}
          className="flex items-center justify-center w-14 h-14 rounded-full bg-crimson text-white shadow-xl hover:bg-wine transition-all duration-300 transform hover:scale-110"
          aria-label="Open AI Chat"
        >
          <Sparkles size={28} />
        </button>
        {/* Tooltip */}
        <span className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 px-3 py-1 rounded-lg text-sm font-medium text-white bg-gray-900 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
          Ask AI
        </span>
      </div>

      {/* Draggable Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={drawerRef}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            drag
            dragConstraints={constraints}
            dragElastic={0.2}
            dragMomentum={true}
            className="fixed top-[var(--navbar-height,64px)] left-4 right-4 z-40 w-auto sm:left-auto sm:right-8 sm:w-full max-w-md md:max-w-lg lg:max-w-xl cursor-grab"
          >
            <div className="relative bg-parchment/95 backdrop-blur-sm rounded-2xl shadow-xl border border-olive/20 overflow-hidden max-h-[80vh] flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-olive/20 cursor-grab">
                <h3 className="text-xl font-bold text-olive flex items-center gap-2">
                  <Sparkles className="text-olive" size={20} />
                  Sacred AI Chat
                </h3>
                <button
                  onClick={close}
                  className="text-olive hover:text-crimson transition"
                  aria-label="Close"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Content */}
              <div className="p-4 overflow-y-auto flex-1">
                <AIChat />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AIChatDrawer;
