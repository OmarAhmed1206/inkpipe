"use client";

import React, { useEffect } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";

/**
 * Silky water-like inertial scroll + ambient parallax backdrop.
 * Works cleanly because native CSS smooth-scroll is disabled on <html>,
 * so `window.scrollTo({ top, behavior: "instant" })` never fights the animation loop.
 */
export function FluidBackdrop({ children }: { children: React.ReactNode }) {
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, {
    stiffness: 85,
    damping: 26,
    mass: 0.4,
  });

  const orb1Y = useTransform(smooth, [0, 1], [-30, 130]);
  const orb2Y = useTransform(smooth, [0, 1], [40, -120]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Only apply wheel inertia on mouse/trackpad devices; keep touch native
    if (window.matchMedia("(pointer: coarse)").matches) return;

    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let rafId: number | null = null;
    let running = false;

    const animate = () => {
      const diff = targetY - currentY;
      // Exponential ease-out gives the gentle "slides a few mm after stopping" water feel
      currentY += diff * 0.095;

      if (Math.abs(diff) < 0.35) {
        currentY = targetY;
        window.scrollTo({ top: currentY, behavior: "instant" as ScrollBehavior });
        running = false;
        rafId = null;
        return;
      }

      window.scrollTo({ top: currentY, behavior: "instant" as ScrollBehavior });
      rafId = requestAnimationFrame(animate);
    };

    const onWheel = (e: WheelEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("select, textarea, [data-native-scroll]")) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;

      e.preventDefault();
      if (!running) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      targetY = Math.min(Math.max(0, targetY + e.deltaY * 1.05), maxScroll);

      if (!running) {
        running = true;
        rafId = requestAnimationFrame(animate);
      }
    };

    const onScrollSync = () => {
      if (!running) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScrollSync, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScrollSync);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <motion.div
          style={{ y: orb1Y }}
          className="will-change-transform absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-gradient-to-br from-teal-400/18 via-cyan-400/10 to-transparent blur-3xl dark:from-teal-500/14 dark:via-emerald-500/8"
        />
        <motion.div
          style={{ y: orb2Y }}
          className="will-change-transform absolute -bottom-32 -right-32 h-[460px] w-[460px] rounded-full bg-gradient-to-tl from-amber-300/14 via-teal-400/8 to-transparent blur-3xl dark:from-indigo-500/14 dark:via-teal-500/8"
        />
      </div>
      {children}
    </div>
  );
}
