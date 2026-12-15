import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  badges?: string[];
  preview?: React.ReactNode;
  onEdit?: () => void;
  onDelete?: () => void;
}

export interface DropdownGroup {
  label: string;
  options: DropdownOption[];
}

interface DropdownSelectProps {
  value: string;
  displayLabel?: string;
  options?: DropdownOption[];
  groups?: DropdownGroup[];
  onChange: (value: string) => void;
  title?: string;
  disabled?: boolean;
  compact?: boolean;
  minWidth?: number;
  menuMinWidth?: number;
  alignRight?: boolean;
  fullWidth?: boolean;
  noTruncate?: boolean;
}

/**
 * Custom dropdown select that ALWAYS opens strictly BELOW the trigger button
 * so the currently selected value remains visible.
 * Supports rich SVG previews and hover edit buttons per item.
 */
export const DropdownSelect: React.FC<DropdownSelectProps> = ({
  value,
  displayLabel,
  options,
  groups,
  onChange,
  title,
  disabled = false,
  compact = false,
  minWidth,
  menuMinWidth,
  alignRight = false,
  fullWidth = false,
  noTruncate = false,
}) => {
  const [open, setOpen] = useState(false);
  const [hoveredVal, setHoveredVal] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    minWidth: number;
    maxHeight: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computePos = (menuWidth?: number, menuHeight?: number) => {
    if (!rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    const minW = Math.max(Math.ceil(rect.width), menuMinWidth ?? 0);
    const actualW = menuWidth ? Math.max(menuWidth, minW) : minW;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;

    let left = alignRight ? rect.right - actualW : rect.left;
    if (left + actualW > vw - pad) {
      left = rect.right - actualW;
    }
    if (left + actualW > vw - pad) {
      left = vw - pad - actualW;
    }
    if (left < pad) left = pad;

    const spaceBelow = vh - rect.bottom - pad - 4;
    const spaceAbove = rect.top - pad - 4;
    const estH = menuHeight ?? 280;
    let top = rect.bottom + 4;
    let maxHeight = Math.max(120, Math.min(vh - 76, spaceBelow));
    if (spaceBelow < Math.min(estH, 180) && spaceAbove > spaceBelow) {
      maxHeight = Math.max(120, Math.min(vh - 76, spaceAbove));
      const usedH = menuHeight ? Math.min(menuHeight, maxHeight) : Math.min(estH, maxHeight);
      top = Math.max(pad, rect.top - 4 - usedH);
    }

    setMenuPos({
      top: Math.round(top),
      left: Math.round(left),
      minWidth: minW,
      maxHeight: Math.round(maxHeight),
    });
  };

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        computePos();
      }
      return next;
    });
  };

  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;
    const mRect = menuRef.current.getBoundingClientRect();
    computePos(Math.ceil(mRect.width), Math.ceil(mRect.height));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onViewportChange = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      if (menuRef.current) {
        const mRect = menuRef.current.getBoundingClientRect();
        computePos(Math.ceil(mRect.width), Math.ceil(mRect.height));
      } else {
        computePos();
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open]);

  const allOptions: DropdownOption[] = [
    ...(options || []),
    ...(groups ? groups.flatMap((g) => g.options) : []),
  ];
  const activeOption = allOptions.find((o) => o.value === value);
  const shownText = displayLabel ?? activeOption?.label ?? value;

  const renderItem = (opt: DropdownOption, _dense: boolean) => {
    const isSelected = opt.value === value;
    const isHovered = hoveredVal === opt.value;
    const showEdit = Boolean(opt.onEdit);
    const showDelete = Boolean(opt.onDelete && isHovered);
    const hasVisibleActions = showEdit || showDelete;
    return (
      <div
        key={opt.value}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          width: '100%',
          minHeight: 36,
          padding: hasVisibleActions ? '5px 5px 5px 10px' : '6px 10px',
          borderRadius: 8,
          background: isSelected ? 'var(--ui-accent-soft)' : isHovered ? 'var(--ui-hover)' : 'transparent',
          color: isSelected ? '#F87171' : 'var(--ui-text)',
          fontSize: 12.5,
          fontWeight: isSelected ? 600 : 400,
          cursor: 'pointer',
          whiteSpace: noTruncate ? 'normal' : 'nowrap',
          boxSizing: 'border-box',
          transition: 'background 0.1s ease',
        }}
        onMouseEnter={() => setHoveredVal(opt.value)}
        onMouseLeave={() => setHoveredVal((v) => (v === opt.value ? null : v))}
        onClick={() => {
          onChange(opt.value);
          setOpen(false);
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
          {opt.preview && (
            <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
              {opt.preview}
            </span>
          )}
          <span
            style={
              noTruncate
                ? { lineHeight: 1.3 }
                : { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
            }
          >
            {opt.label}
          </span>
        </span>
        {(opt.badges?.length || showEdit || showDelete) ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {opt.badges && opt.badges.length > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {opt.badges.map((b, bi) => (
                  <span
                    key={bi}
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--ui-text-muted)',
                      background: 'var(--ui-panel-subtle)',
                      border: '1px solid var(--ui-border)',
                      borderRadius: 5,
                      padding: '1px 6px',
                      lineHeight: 1.35,
                    }}
                  >
                    {b}
                  </span>
                ))}
              </span>
            )}
            {showEdit && (
              <button
                type="button"
                className="icon-mini-btn"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  opacity: isHovered || isSelected ? 1 : 0.45,
                  transition: 'opacity 0.12s ease',
                }}
                title="Редактировать"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  opt.onEdit?.();
                }}
              >
                <Pencil size={12} />
              </button>
            )}
            {showDelete && (
              <button
                type="button"
                className="icon-mini-btn"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  color: '#DC2626',
                }}
                title="Удалить"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  opt.onDelete?.();
                }}
              >
                <Trash2 size={12} />
              </button>
            )}
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        display: fullWidth ? 'flex' : 'inline-flex',
        width: fullWidth ? '100%' : undefined,
        minWidth: fullWidth ? 0 : minWidth,
        maxWidth: '100%',
        textTransform: 'none',
        letterSpacing: 0,
      }}
      title={title}
    >
      <button
        type="button"
        disabled={disabled}
        className="select-input"
        onClick={toggleOpen}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          width: '100%',
          minWidth: 0,
          overflow: 'hidden',
          height: compact ? 28 : 32,
          padding: compact ? '0 8px' : '0 10px',
          fontSize: compact ? 12 : 12.5,
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
          whiteSpace: 'nowrap',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            overflow: 'hidden',
            minWidth: 0,
            flex: 1,
          }}
        >
          {activeOption?.preview && (
            <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
              {activeOption.preview}
            </span>
          )}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {shownText}
          </span>
        </span>
        <ChevronDown
          size={compact ? 11 : 13}
          style={{
            flexShrink: 0,
            opacity: 0.6,
            transform: open ? 'rotate(180deg)' : undefined,
            transition: 'transform 0.14s ease',
          }}
        />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              minWidth: menuPos.minWidth,
              maxWidth: noTruncate
                ? 'min(420px, calc(100vw - 24px))'
                : 'min(320px, calc(100vw - 24px))',
              width: 'max-content',
              boxSizing: 'border-box',
              maxHeight: menuPos.maxHeight,
              overflowY: 'auto',
              background: 'var(--ui-panel)',
              border: '1px solid var(--ui-border)',
              borderRadius: 12,
              boxShadow: 'var(--ui-shadow)',
              padding: 6,
              zIndex: 9999,
              textTransform: 'none',
              letterSpacing: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            {options && options.map((opt) => renderItem(opt, false))}

            {groups &&
              groups.map((grp, gIdx) => {
                if (grp.options.length === 0) return null;
                return (
                  <div
                    key={grp.label}
                    style={{
                      marginTop: gIdx > 0 ? 4 : 0,
                      paddingTop: gIdx > 0 ? 6 : 0,
                      borderTop: gIdx > 0 ? '1px solid var(--ui-border)' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <div
                      style={{
                        padding: '4px 8px 3px',
                        fontSize: 12,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: 0.5,
                        color: '#94A3B8',
                      }}
                    >
                      {grp.label}
                    </div>
                    {grp.options.map((opt) => renderItem(opt, true))}
                  </div>
                );
              })}
          </div>,
          document.body
        )}
    </div>
  );
};
