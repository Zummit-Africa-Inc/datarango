"use client";

import type { CSSProperties, ReactNode, PointerEvent } from "react";
import { useRef, useState } from "react";

interface DraggableProps {
  children: ReactNode;
  initialPosition?: {
    x: number;
    y: number;
  };
  className?: string;
  disabled?: boolean;
  dragHandle?: boolean;
}

export const Draggable = ({
  children,
  initialPosition = { x: 20, y: 20 },
  className,
  disabled = false,
  dragHandle = false,
}: DraggableProps) => {
  const [position, setPosition] = useState(initialPosition);
  const [isDragging, setIsDragging] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const dragOffset = useRef({ x: 0, y: 0 });

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;

    const element = ref.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();

    dragOffset.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;

    const element = ref.current;
    if (!element) return;

    const { offsetWidth, offsetHeight } = element;

    const maxX = window.innerWidth - offsetWidth;
    const maxY = window.innerHeight - offsetHeight;

    const x = Math.min(Math.max(0, e.clientX - dragOffset.current.x), maxX);

    const y = Math.min(Math.max(0, e.clientY - dragOffset.current.y), maxY);

    setPosition({ x, y });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const style: CSSProperties = {
    position: "fixed",
    left: position.x,
    top: position.y,
    touchAction: "none",
    userSelect: "none",
    cursor: disabled ? "default" : isDragging ? "grabbing" : "grab",
    zIndex: 9999,
  };

  return (
    <div
      ref={ref}
      style={style}
      className={className}
      onPointerDown={dragHandle ? undefined : handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {dragHandle ? (
        <div className="cursor-grab active:cursor-grabbing" onPointerDown={handlePointerDown}>
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
};
