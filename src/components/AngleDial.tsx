import React, { useRef, useState } from 'react';

interface AngleDialProps {
  angle: number;
  onChange: (angle: number) => void;
}

/**
 * Interactive 360° circular compass dial (0° = top / 12 o'clock, clockwise: 90° right, 180° bottom, 270° left).
 * Hold Shift while dragging to snap to 15° steps.
 */
export const AngleDial: React.FC<AngleDialProps> = ({ angle, onChange }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState(false);

  const normalized = angle === 360 ? 360 : ((Math.round(angle) % 360) + 360) % 360;
  // Convert compass angle (0° = top, clockwise) to SVG radians (0 = right)
  const rad = ((normalized - 90) * Math.PI) / 180;
  const cx = 56;
  const cy = 56;
  const r = 40;
  const handleX = cx + Math.cos(rad) * r;
  const handleY = cy + Math.sin(rad) * r;

  const updateFromPointer = (clientX: number, clientY: number, snap15: boolean) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    // 0° at top (12 o'clock), increasing clockwise
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    deg = ((deg % 360) + 360) % 360;
    if (snap15) {
      deg = Math.round(deg / 15) * 15;
    }
    onChange(Math.round(deg) % 360);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <svg
        ref={svgRef}
        width={112}
        height={112}
        viewBox="0 0 112 112"
        style={{
          cursor: dragging ? 'grabbing' : 'pointer',
          userSelect: 'none',
          touchAction: 'none',
          flexShrink: 0,
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromPointer(e.clientX, e.clientY, e.shiftKey);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromPointer(e.clientX, e.clientY, e.shiftKey);
        }}
        onPointerUp={(e) => {
          if (dragging) {
            e.currentTarget.releasePointerCapture(e.pointerId);
            setDragging(false);
          }
        }}
      >
        {/* Outer dial track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="var(--ui-panel-subtle)"
          stroke="var(--ui-border)"
          strokeWidth={2}
        />

        {/* 8 subtle 45° compass ticks */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
          const tr = (deg * Math.PI) / 180;
          const isMajor = deg % 90 === 0;
          const inner = isMajor ? r - 6 : r - 4;
          const outer = r + 1;
          return (
            <line
              key={deg}
              x1={cx + Math.cos(tr) * inner}
              y1={cy + Math.sin(tr) * inner}
              x2={cx + Math.cos(tr) * outer}
              y2={cy + Math.sin(tr) * outer}
              stroke={isMajor ? '#94A3B8' : '#CBD5E1'}
              strokeWidth={isMajor ? 1.5 : 1}
            />
          );
        })}

        {/* Direction line from center to handle */}
        <line
          x1={cx}
          y1={cy}
          x2={handleX}
          y2={handleY}
          stroke="#E42313"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Center station dot */}
        <circle cx={cx} cy={cy} r={4} fill="var(--ui-text)" />

        {/* Draggable knob */}
        <circle
          cx={handleX}
          cy={handleY}
          r={7}
          fill="#E42313"
          stroke="#FFFFFF"
          strokeWidth={2}
        />

        {/* Degree readout */}
        <text
          x={cx}
          y={cy + 20}
          textAnchor="middle"
          fontSize={10}
          fontWeight={700}
          fill="var(--ui-text-muted)"
          fontFamily="inherit"
        >
          {normalized}°
        </text>
      </svg>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            height: 28,
            padding: '0 8px',
            borderRadius: 8,
            border: '1px solid var(--ui-border)',
            background: 'var(--ui-panel-subtle)',
            gap: 4,
            alignSelf: 'flex-start',
          }}
        >
          <input
            type="number"
            min={0}
            max={360}
            value={normalized}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (!Number.isNaN(val)) {
                if (val === 360) onChange(360);
                else onChange(((val % 360) + 360) % 360);
              }
            }}
            style={{
              width: 42,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--ui-text)',
              textAlign: 'right',
              padding: 0,
            }}
          />
          <span style={{ fontSize: 12, color: '#94A3B8', fontWeight: 500 }}>°</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 3,
          }}
        >
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <button
              key={deg}
              type="button"
              className={`chip ${(normalized % 360) === deg ? 'active' : ''}`}
              style={{
                padding: '3px 0',
                fontSize: 10.5,
                textAlign: 'center',
                minWidth: 0,
              }}
              onClick={() => onChange(deg)}
            >
              {deg}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
