import React from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';
import { IOS_SPRING_SOFT } from './iosMotion';

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  deep?: boolean;
  spotlightColor?: string;
}

export function SpotlightCard({
  children,
  className = '',
  deep = false,
  spotlightColor = 'rgba(159, 164, 255, 0.16)',
}: SpotlightCardProps) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 220, damping: 28, mass: 0.5 });
  const smoothY = useSpring(rawY, { stiffness: 220, damping: 28, mass: 0.5 });

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Jump immediately to the exact entry point so it never slides in from a corner
    rawX.jump(x);
    rawY.jump(y);
    smoothX.jump(x);
    smoothY.jump(y);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    rawX.set(e.clientX - rect.left);
    rawY.set(e.clientY - rect.top);
  };

  const background = useMotionTemplate`radial-gradient(320px circle at ${smoothX}px ${smoothY}px, ${spotlightColor}, transparent 72%)`;
  const halftoneMask = useMotionTemplate`radial-gradient(210px circle at ${smoothX}px ${smoothY}px, black 0%, transparent 78%)`;

  return (
    <motion.div
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      whileHover={{ y: -5, scale: 1.01 }}
      whileTap={{ scale: 0.988 }}
      transition={IOS_SPRING_SOFT}
      className={`group relative overflow-hidden ${deep ? 'deep-glass-card' : 'glass-card'} ${className}`}
    >
      {/* Smooth ambient frost spotlight */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background }}
      />
      {/* Reactive micro-halftone dot layer revealed under pointer */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        style={{
          backgroundImage: 'radial-gradient(rgba(180, 188, 255, 0.34) 1px, transparent 1px)',
          backgroundSize: '10px 10px',
          maskImage: halftoneMask,
          WebkitMaskImage: halftoneMask,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
