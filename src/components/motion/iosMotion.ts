export const IOS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const IOS_SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 240,
  damping: 24,
  mass: 0.9,
};

export const IOS_SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 26,
  mass: 0.85,
};

export const IOS_SPRING_REVEAL = {
  type: 'spring' as const,
  stiffness: 115,
  damping: 16,
  mass: 1.05,
};
