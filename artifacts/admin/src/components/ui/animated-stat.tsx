import { useEffect, useRef } from "react";
import {
  motion,
  useSpring,
  useTransform,
  useInView,
  type Variants,
} from "framer-motion";
import { cn } from "@/lib/utils";

// Shared viewport config so every stat/bar in this module starts its animation
// only once it has scrolled into view (and never replays). `amount` is the
// fraction of the element that must be visible before the count-up / fill runs.
const IN_VIEW_ONCE = { once: true, amount: 0.4 } as const;

function getLAKScale(kip: number): { divisor: number; unit: string } {
  if (kip >= 1_000_000_000_000_000)
    return { divisor: 1_000_000_000_000_000, unit: "ລ້ານຕື້ກີບ" };
  if (kip >= 1_000_000_000_000)
    return { divisor: 1_000_000_000_000, unit: "ພັນຕື້ກີບ" };
  if (kip >= 1_000_000_000)
    return { divisor: 1_000_000_000, unit: "ຕື້ກີບ" };
  if (kip >= 1_000_000)
    return { divisor: 1_000_000, unit: "ລ້ານກີບ" };
  return { divisor: 1, unit: "ກີບ" };
}

interface AnimatedLAKProps {
  value: number;
  className?: string;
  unitClassName?: string;
  style?: React.CSSProperties;
  maxDecimals?: number;
  title?: string;
}

export const AnimatedLAK = ({
  value,
  className,
  unitClassName,
  style,
  maxDecimals = 2,
  title,
}: AnimatedLAKProps) => {
  const { divisor, unit } = getLAKScale(value);
  const target = value / divisor;

  // Hold the count-up at 0 until the number scrolls into view, then run once.
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, IN_VIEW_ONCE);

  const spring = useSpring(0, { mass: 0.8, stiffness: 60, damping: 15 });
  const display = useTransform(spring, (v) =>
    parseFloat(v.toFixed(maxDecimals)).toLocaleString("en-US"),
  );

  useEffect(() => {
    if (inView) spring.set(target);
  }, [inView, spring, target]);

  if (value === 0)
    return (
      <span ref={ref} className={className} style={style} title={title}>
        0 <span className={unitClassName}>{unit}</span>
      </span>
    );

  return (
    <span ref={ref} className={className} style={style} title={title}>
      <motion.span>{display}</motion.span>{" "}
      <span className={unitClassName}>{unit}</span>
    </span>
  );
};

interface AnimatedProgressBarProps {
  value: number;
  color: string;
  className?: string;
  delay?: number;
}

export const AnimatedProgressBar = ({
  value,
  color,
  className,
  delay = 0.35,
}: AnimatedProgressBarProps) => (
  <div
    className={cn(
      "h-1 rounded-full overflow-hidden bg-white/60 dark:bg-black/20",
      className,
    )}
  >
    <motion.div
      className="h-full rounded-full"
      style={{ background: color }}
      initial={{ width: "0%" }}
      whileInView={{ width: `${Math.min(value, 100)}%` }}
      viewport={IN_VIEW_ONCE}
      transition={{ duration: 1.2, delay, ease: [0.25, 1, 0.5, 1] }}
    />
  </div>
);

interface ProportionSegment {
  key: string;
  share: number;
  color: string;
}

interface AnimatedProportionBarProps {
  segments: ProportionSegment[];
  className?: string;
}

export const AnimatedProportionBar = ({
  segments,
  className,
}: AnimatedProportionBarProps) => (
  <div
    className={cn(
      "flex h-2 w-full overflow-hidden rounded-full bg-white/15",
      className,
    )}
  >
    {segments
      .filter((s) => s.share > 0)
      .map((seg, i) => (
        <motion.div
          key={seg.key}
          className="h-full"
          style={{ background: seg.color }}
          initial={{ width: "0%" }}
          whileInView={{ width: `${Math.max(seg.share, 1.5)}%` }}
          viewport={IN_VIEW_ONCE}
          transition={{
            duration: 1,
            delay: 0.2 + i * 0.07,
            ease: [0.25, 1, 0.5, 1],
          }}
        />
      ))}
  </div>
);

const barFillVariants: Variants = {
  hidden: { scaleY: 0, opacity: 0 },
  visible: (i: number) => ({
    scaleY: 1,
    opacity: 1,
    transition: {
      type: "spring",
      stiffness: 120,
      damping: 14,
      delay: i * 0.04,
    },
  }),
};

interface SparkBarData {
  value: number;
  color?: string;
}

interface AnimatedSparklineProps {
  data: SparkBarData[];
  height?: number;
  className?: string;
}

export const AnimatedSparkline = ({
  data,
  height = 32,
  className,
}: AnimatedSparklineProps) => {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  return (
    <div
      className={cn("flex items-end gap-[2px]", className)}
      style={{ height }}
    >
      {data.map((item, i) => {
        const pct = Math.max((item.value / maxVal) * 100, 6);
        return (
          <motion.div
            key={i}
            className="flex-1 rounded-t-[2px] origin-bottom"
            style={{ height: `${pct}%`, background: item.color ?? "white" }}
            variants={barFillVariants}
            initial="hidden"
            whileInView="visible"
            viewport={IN_VIEW_ONCE}
            custom={i}
          />
        );
      })}
    </div>
  );
};

interface AnimatedHBarProps {
  pct: number;
  color: string;
  delay?: number;
  className?: string;
}

export const AnimatedHBar = ({
  pct,
  color,
  delay = 0,
  className,
}: AnimatedHBarProps) => (
  <div
    className={cn(
      "h-3 rounded-full bg-[#f1f5f9] dark:bg-[#0f111a] overflow-hidden",
      className,
    )}
  >
    <motion.div
      className="h-full rounded-full"
      style={{ background: color }}
      initial={{ width: "0%" }}
      whileInView={{ width: `${Math.max(pct, pct > 0 ? 1.5 : 0)}%` }}
      viewport={IN_VIEW_ONCE}
      transition={{ duration: 1, delay, ease: [0.25, 1, 0.5, 1] }}
    />
  </div>
);

