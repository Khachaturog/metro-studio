import React from 'react';

export interface ParsedLineCss {
  style: React.CSSProperties;
  innerStripeStroke?: string;
  innerStripeWidth?: number;
}

/**
 * Safely parse raw CSS declarations (including custom --inner-stripe-stroke / --inner-stripe-width for double MCC/MCD lines)
 * into a React.CSSProperties object for live SVG styling.
 */
export function parseCssDeclarations(css?: string): React.CSSProperties {
  return parseLineCss(css).style;
}

export function parseLineCss(css?: string): ParsedLineCss {
  if (!css || !css.trim()) return { style: {} };
  const style: Record<string, string> = {};
  let innerStripeStroke: string | undefined;
  let innerStripeWidth: number | undefined;

  const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const parts = cleaned.split(';');
  for (const part of parts) {
    const colon = part.indexOf(':');
    if (colon <= 0) continue;
    const rawProp = part.slice(0, colon).trim().toLowerCase();
    const rawVal = part.slice(colon + 1).trim();
    if (!rawProp || !rawVal) continue;
    if (/expression\s*\(|javascript:/i.test(rawVal)) continue;

    if (rawProp === '--inner-stripe-stroke') {
      innerStripeStroke = rawVal;
      continue;
    }
    if (rawProp === '--inner-stripe-width') {
      const num = parseFloat(rawVal);
      if (!Number.isNaN(num) && num >= 0) innerStripeWidth = num;
      continue;
    }

    const camel = rawProp.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
    style[camel] = rawVal;
  }

  return {
    style: style as React.CSSProperties,
    innerStripeStroke,
    innerStripeWidth,
  };
}
