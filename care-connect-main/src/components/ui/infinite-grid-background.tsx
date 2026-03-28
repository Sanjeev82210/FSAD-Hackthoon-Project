import { useEffect } from 'react';
import { motion, useMotionValue, useMotionTemplate, useAnimationFrame } from 'framer-motion';

/**
 * InfiniteGridBackground
 * Fixed-position animated grid behind all page content.
 * BUG-01 fixed: event listener moved into useEffect with proper cleanup
 * BUG-03 fixed: unique id props passed to each GridPattern to prevent SVG id collision
 */
export function InfiniteGridBackground() {
  const mouseX = useMotionValue(-9999);
  const mouseY = useMotionValue(-9999);
  const gridOffsetX = useMotionValue(0);
  const gridOffsetY = useMotionValue(0);

  // BUG-01 FIX: register global mouse listener inside useEffect so it is
  // properly cleaned up when the component unmounts (no memory leak).
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    // Cleanup — runs on unmount and before every re-effect (React Strict Mode safe)
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []); // mouseX/mouseY are stable MotionValues — no re-registration needed

  // Continuous grid drift
  useAnimationFrame(() => {
    gridOffsetX.set((gridOffsetX.get() + 0.25) % 40);
    gridOffsetY.set((gridOffsetY.get() + 0.25) % 40);
  });

  const maskImage = useMotionTemplate`radial-gradient(380px circle at ${mouseX}px ${mouseY}px, black, transparent)`;

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
      {/* Static base grid (very faint) */}
      <div className="absolute inset-0 opacity-[0.04] dark:opacity-[0.06]">
        {/* BUG-03 FIX: unique patternId so two SVGs don't share the same id */}
        <GridPattern patternId="grid-base" offsetX={gridOffsetX} offsetY={gridOffsetY} />
      </div>

      {/* Mouse-reveal grid layer */}
      <motion.div
        className="absolute inset-0 opacity-50"
        style={{ maskImage, WebkitMaskImage: maskImage as any }}
      >
        <GridPattern patternId="grid-reveal" offsetX={gridOffsetX} offsetY={gridOffsetY} />
      </motion.div>

      {/* Brand color blobs */}
      <div className="absolute right-[-10%] top-[-15%] h-[45%] w-[35%] rounded-full bg-primary/20 dark:bg-primary/15 blur-[100px]" />
      <div className="absolute left-[-8%] bottom-[-18%] h-[40%] w-[30%] rounded-full bg-accent/20 dark:bg-accent/15 blur-[110px]" />
      <div className="absolute right-[20%] top-[40%] h-[20%] w-[20%] rounded-full bg-primary/10 blur-[80px]" />
    </div>
  );
}

/** BUG-03 FIX: accepts a unique patternId so multiple instances never clash */
function GridPattern({
  patternId,
  offsetX,
  offsetY,
}: {
  patternId: string;
  offsetX: any;
  offsetY: any;
}) {
  return (
    <svg className="w-full h-full text-foreground">
      <defs>
        <motion.pattern
          id={patternId}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
          x={offsetX}
          y={offsetY}
        >
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
          />
        </motion.pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
