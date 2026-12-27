"use client";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {/* reducedMotion="user" drops transforms for people who ask the OS for less motion */}
      <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 460, damping: 40, mass: 0.9 }}>
        {children}
        <Toaster position="bottom-right" offset={20} mobileOffset={{ bottom: 84, left: 12, right: 12 }} toastOptions={{ duration: 6000 }} />
      </MotionConfig>
    </ThemeProvider>
  );
}
