import React from "react";
import Svg, { Circle, Rect } from "react-native-svg";

interface Props {
  /** Outer pixel size (width and height). */
  size?: number;
  /** Fill color of the robot body — the "white" parts. */
  color?: string;
  /** Background color punched through the eyes/mouth. Should match the
   *  surface the icon sits on (e.g. the FAB's circle color). */
  bg?: string;
}

/**
 * Cartoon robot face — rounded-square head with two round eyes,
 * a short mouth slot, and a small antenna ball on top.
 *
 * Drawn at viewBox 0 0 24 24 so it composes cleanly with text and other
 * 24-grid icons. Rendered as SVG (not an icon-font glyph) so the geometry
 * is identical across iOS, Android, and web — matching the design spec
 * exactly rather than approximating with `robot` / `robot-happy` from
 * MaterialCommunityIcons.
 */
export function RobotIcon({
  size = 24,
  color = "#ffffff",
  bg = "#2563EB",
}: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {/* Antenna ball */}
      <Circle cx={12} cy={2.6} r={1.2} fill={color} />
      {/* Antenna stem */}
      <Rect x={11.4} y={3.7} width={1.2} height={1.7} fill={color} />
      {/* Head — rounded square */}
      <Rect x={4} y={5.5} width={16} height={13.5} rx={3.6} ry={3.6} fill={color} />
      {/* Left eye */}
      <Circle cx={9} cy={11.4} r={1.4} fill={bg} />
      {/* Right eye */}
      <Circle cx={15} cy={11.4} r={1.4} fill={bg} />
      {/* Mouth */}
      <Rect x={9} y={14.6} width={6} height={1.5} rx={0.7} ry={0.7} fill={bg} />
    </Svg>
  );
}
