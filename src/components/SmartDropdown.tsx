import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface SmartDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  title?: string;
  width?: number; // Target width in pixels (e.g. 260)
  minWidth?: number;
  align?: 'auto' | 'left' | 'right';
  className?: string;
  showMobileHeader?: boolean;
}

export const SmartDropdown: React.FC<SmartDropdownProps> = ({
  isOpen,
  onClose,
  trigger,
  children,
  title,
  width = 260,
  minWidth,
  align = 'auto',
  className = '',
  showMobileHeader = true,
}) => {
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  // Measure and position the dropdown relative to the trigger and viewport boundaries
  const updatePosition = () => {
    if (!triggerRef.current) return;

    const tRect = triggerRef.current.getBoundingClientRect();
    const vWidth = window.innerWidth;
    const vHeight = window.innerHeight;
    const mobile = vWidth < 640;
    setIsMobile(mobile);

    // Desired dropdown width constrained by viewport
    const effectiveWidth = Math.min(width, vWidth - 24);
    const menuHeight = menuRef.current ? menuRef.current.offsetHeight : 280;

    let targetLeft = tRect.left;

    if (align === 'right') {
      targetLeft = tRect.right - effectiveWidth;
    } else if (align === 'left') {
      targetLeft = tRect.left;
    } else {
      // Auto alignment: if trigger center is in right half of viewport, align to right edge of trigger
      const triggerCenter = tRect.left + tRect.width / 2;
      if (triggerCenter > vWidth / 2) {
        targetLeft = tRect.right - effectiveWidth;
      } else {
        targetLeft = tRect.left;
      }
    }

    // Strict boundary clamping: dropdown MUST NOT hang outside the screen
    if (targetLeft + effectiveWidth > vWidth - 12) {
      targetLeft = vWidth - effectiveWidth - 12;
    }
    if (targetLeft < 12) {
      targetLeft = 12;
    }

    // Vertical positioning: default downwards, flip upwards if insufficient room below
    let targetTop = tRect.bottom + 6;
    const availableBelow = vHeight - tRect.bottom - 16;
    const availableAbove = tRect.top - 16;

    if (availableBelow < 180 && availableAbove > availableBelow) {
      // Flip upwards
      targetTop = Math.max(12, tRect.top - menuHeight - 6);
    }

    const calculatedMaxHeight = Math.max(200, Math.min(480, vHeight - targetTop - 16));

    setCoords({
      top: Math.round(targetTop),
      left: Math.round(targetLeft),
      width: Math.round(effectiveWidth),
      maxHeight: Math.round(calculatedMaxHeight),
    });
  };

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, width, align]);

  useEffect(() => {
    if (!isOpen) return;

    const handleResize = () => updatePosition();
    const handleScroll = () => updatePosition();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) {
        return; // Handled by trigger's own onClick
      }
      if (menuRef.current && !menuRef.current.contains(target)) {
        onClose();
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen, onClose]);

  return (
    <>
      <div ref={triggerRef} className="inline-block">
        {trigger}
      </div>

      {isOpen &&
        coords &&
        createPortal(
          <>
            {/* Backdrop: translucent on mobile for clean touch dismiss, transparent on tablet/desktop */}
            <div
              className={`fixed inset-0 z-[9998] transition-opacity ${
                isMobile ? 'bg-slate-950/30 backdrop-blur-[1px]' : 'bg-transparent'
              }`}
              onClick={onClose}
              aria-hidden="true"
            />

            {/* Viewport-Clamped Dropdown Floating Menu */}
            <div
              ref={menuRef}
              style={{
                position: 'fixed',
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: `${coords.width}px`,
                minWidth: minWidth ? `${minWidth}px` : undefined,
                maxHeight: `${coords.maxHeight}px`,
                zIndex: 9999,
              }}
              className={`bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150 ${className}`}
              role="menu"
              aria-orientation="vertical"
              onClick={(e) => {
                // Clicking inside shouldn't close the backdrop unless intended
                e.stopPropagation();
              }}
            >
              {/* Optional Mobile Header for enhanced context on phones */}
              {isMobile && showMobileHeader && title && (
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {title}
                  </span>
                  <button
                    onClick={onClose}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    aria-label="Close menu"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Scrollable Menu Items Container */}
              <div className="overflow-y-auto py-1 divide-y divide-slate-100 dark:divide-slate-800/60">
                {children}
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
};
