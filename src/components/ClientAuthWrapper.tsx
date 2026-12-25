"use client";

import { SessionProvider } from "next-auth/react";
import { MotionConfig } from "framer-motion";
import AuthSync from "./AuthSync";

interface ClientAuthWrapperProps {
  children: React.ReactNode;
}

const ClientAuthWrapper: React.FC<ClientAuthWrapperProps> = ({ children }) => {
  return (
    <SessionProvider>
      <AuthSync />
      {/* Honor prefers-reduced-motion for every framer-motion component
          (verse cards, drawers, panels) without per-component flags. */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </SessionProvider>
  );
};

export default ClientAuthWrapper;
