import React from 'react';
import { BadgeStyle } from '../types/metro';

interface LineBadgeProps {
  code: string;
  color: string;
  textColor?: string;
  badgeStyle?: BadgeStyle;
  size?: number;
}

/**
 * HTML Line Badge used in sidebar, inspector, and legend.
 * Follows Moscow DoT conventions:
 * - circle: standard metro line (1..16)
 * - ring: MCC / Monorail (white core + colored ring, dark digit)
 * - parallelogram: MCD diameters (D1..D5 skewed badge)
 * - rounded: pill/rounded square (London/Tokyo)
 */
export const LineBadge: React.FC<LineBadgeProps> = ({
  code,
  color,
  textColor = '#FFFFFF',
  badgeStyle = 'circle',
  size = 24,
}) => {
  const fontSize = code.length > 2 ? size * 0.42 : code.length === 2 ? size * 0.48 : size * 0.56;

  if (badgeStyle === 'ring') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          borderRadius: '50%',
          background: '#FFFFFF',
          border: `2.5px solid ${color}`,
          color: '#141414',
          fontSize,
          fontWeight: 700,
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        {code}
      </span>
    );
  }

  if (badgeStyle === 'parallelogram') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: size * 1.25,
          height: size * 0.85,
          padding: '0 4px',
          background: color,
          color: textColor,
          fontSize,
          fontWeight: 700,
          lineHeight: 1,
          transform: 'skewX(-14deg)',
          borderRadius: 2,
          flexShrink: 0,
        }}
      >
        <span style={{ transform: 'skewX(14deg)' }}>{code}</span>
      </span>
    );
  }

  if (badgeStyle === 'rounded') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: size,
          height: size * 0.88,
          padding: '0 5px',
          borderRadius: 5,
          background: color,
          color: textColor,
          fontSize,
          fontWeight: 700,
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        {code}
      </span>
    );
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        color: textColor,
        fontSize,
        fontWeight: 700,
        lineHeight: 1,
        flexShrink: 0,
      }}
    >
      {code}
    </span>
  );
};
