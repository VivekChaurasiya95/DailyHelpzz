import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

interface WavePatternProps {
  opacity?: number;
  variant?: "header" | "card";
}

/**
 * Restrained tonal contour weave rendered at very low opacity so typography
 * remains effortlessly legible on dark ink surfaces.
 */
export function WavePattern({
  opacity = 0.09,
  variant = "header",
}: WavePatternProps) {
  const lines =
    variant === "header"
      ? [
          "M-20 48 C 80 16, 170 96, 270 52 C 340 24, 385 48, 440 24",
          "M-20 72 C 90 40, 180 120, 280 76 C 350 48, 395 72, 440 48",
          "M-20 96 C 100 64, 190 144, 290 100 C 360 72, 405 96, 440 72",
          "M-20 120 C 110 88, 200 168, 300 124 C 370 96, 415 120, 440 96",
          "M110 -12 C 185 48, 265 18, 340 92 C 385 136, 420 116, 460 144",
        ]
      : [
          "M-12 116 C 68 74, 148 148, 232 96 C 288 64, 324 84, 368 48",
          "M-12 136 C 78 94, 158 168, 242 116 C 298 84, 334 104, 368 68",
          "M118 -12 C 188 52, 256 28, 312 104 C 344 148, 368 128, 396 156",
        ];

  const viewBox = variant === "header" ? "0 0 420 190" : "0 0 340 170";

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      <Svg
        width="100%"
        height="100%"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
      >
        {lines.map((d, i) => (
          <Path
            key={i}
            d={d}
            fill="none"
            stroke="#FAF9F6"
            strokeWidth={0.85}
            strokeOpacity={0.45 + (i % 2) * 0.25}
          />
        ))}
      </Svg>
    </View>
  );
}
