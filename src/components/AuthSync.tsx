"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useAuthStore } from "@/store/authStore";

const AuthSync = () => {
  const { data: session } = useSession();
  const setAuth = useAuthStore((state) => state.setAuth);

  useEffect(() => {
    if (session?.user) {
      const user = {
        id: session.user.id || "",
        username: session.user.name || "",
        email: session.user.email || "",
        image: session.user.image || undefined,
      };

      setAuth("", user);
    }
  }, [session, setAuth]);

  return null;
};

export default AuthSync;
