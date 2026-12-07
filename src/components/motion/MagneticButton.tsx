import React from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { IOS_EASE, IOS_SPRING_REVEAL, IOS_SPRING_SNAPPY } from './iosMotion';

export function MagneticWrap({
  children,
  strength = 0.2,
  className = '',
}: {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 20, mass: 0.7 });
  const sy = useSpring(y, { stiffness: 260, damping: 20, mass: 0.7 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      whileHover={{ scale: 1.025 }}
      whileTap={{ scale: 0.955 }}
      transition={IOS_SPRING_SNAPPY}
      style={{ x: sx, y: sy }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function MotionReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.965, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.14, margin: '0px 0px -48px 0px' }}
      transition={{
        ...IOS_SPRING_REVEAL,
        delay,
        opacity: { duration: 0.65, delay, ease: IOS_EASE },
        filter: { duration: 0.55, delay, ease: IOS_EASE },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
