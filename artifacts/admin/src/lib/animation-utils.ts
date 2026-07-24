export function cardEnterVariants(i: number) {
  return {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.38, delay: i * 0.06, ease: [0.25, 1, 0.5, 1] as const },
  };
}
