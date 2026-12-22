import React, { useState, useRef, useCallback } from 'react';

interface PanOffset {
  x: number;
  y: number;
}

interface UsePinchAndPanOptions {
  baseScale: number;
  minScale?: number;
  maxScale?: number;
  allowPageScrollWhenUnzoomed?: boolean;
}

export function usePinchAndPan({
  baseScale,
  minScale = 0.3,
  maxScale = 2.2,
  allowPageScrollWhenUnzoomed = false,
}: UsePinchAndPanOptions) {
  const [zoomOffset, setZoomOffset] = useState(0);
  const [pan, setPan] = useState<PanOffset>({ x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState(false);

  const gestureRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    startDist: number;
    startZoomOffset: number;
    startPan: PanOffset;
    startPoint: PanOffset;
  }>({
    mode: 'none',
    startDist: 0,
    startZoomOffset: 0,
    startPan: { x: 0, y: 0 },
    startPoint: { x: 0, y: 0 },
  });

  const clampZoomOffset = useCallback(
    (offset: number) => {
      const targetScale = baseScale + offset;
      const clampedScale = Math.max(minScale, Math.min(maxScale, targetScale));
      return clampedScale - baseScale;
    },
    [baseScale, minScale, maxScale]
  );

  const effectiveScale = Math.max(minScale, Math.min(maxScale, baseScale + zoomOffset));
  const isZoomedOrPanned = Math.abs(zoomOffset) > 0.02 || Math.abs(pan.x) > 1 || Math.abs(pan.y) > 1;

  const zoomIn = useCallback(() => {
    setZoomOffset((prev) => clampZoomOffset(prev + 0.1));
  }, [clampZoomOffset]);

  const zoomOut = useCallback(() => {
    setZoomOffset((prev) => clampZoomOffset(prev - 0.1));
  }, [clampZoomOffset]);

  const resetZoom = useCallback(() => {
    setZoomOffset(0);
    setPan({ x: 0, y: 0 });
  }, []);

  const getDistance = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const getMidpoint = (t1: React.Touch, t2: React.Touch): PanOffset => ({
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  });

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2) {
        const dist = getDistance(e.touches[0], e.touches[1]);
        const mid = getMidpoint(e.touches[0], e.touches[1]);
        gestureRef.current = {
          mode: 'pinch',
          startDist: dist || 1,
          startZoomOffset: zoomOffset,
          startPan: pan,
          startPoint: mid,
        };
        setIsInteracting(true);
      } else if (e.touches.length === 1) {
        if (allowPageScrollWhenUnzoomed && !isZoomedOrPanned) {
          gestureRef.current.mode = 'none';
          return;
        }
        gestureRef.current = {
          mode: 'pan',
          startDist: 0,
          startZoomOffset: zoomOffset,
          startPan: pan,
          startPoint: { x: e.touches[0].clientX, y: e.touches[0].clientY },
        };
        setIsInteracting(true);
      }
    },
    [zoomOffset, pan, allowPageScrollWhenUnzoomed, isZoomedOrPanned]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const g = gestureRef.current;
      if (e.touches.length === 2) {
        if (g.mode !== 'pinch') {
          g.mode = 'pinch';
          g.startDist = getDistance(e.touches[0], e.touches[1]) || 1;
          g.startZoomOffset = zoomOffset;
          g.startPan = pan;
          g.startPoint = getMidpoint(e.touches[0], e.touches[1]);
        }
        const dist = getDistance(e.touches[0], e.touches[1]);
        const mid = getMidpoint(e.touches[0], e.touches[1]);
        const startScale = baseScale + g.startZoomOffset;
        const nextScale = startScale * (dist / (g.startDist || 1));
        setZoomOffset(clampZoomOffset(nextScale - baseScale));
        setPan({
          x: g.startPan.x + (mid.x - g.startPoint.x),
          y: g.startPan.y + (mid.y - g.startPoint.y),
        });
      } else if (e.touches.length === 1 && g.mode === 'pan') {
        const dx = e.touches[0].clientX - g.startPoint.x;
        const dy = e.touches[0].clientY - g.startPoint.y;
        setPan({ x: g.startPan.x + dx, y: g.startPan.y + dy });
      }
    },
    [baseScale, clampZoomOffset, zoomOffset, pan]
  );

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 0) {
      gestureRef.current.mode = 'none';
      setIsInteracting(false);
    } else if (e.touches.length === 1 && gestureRef.current.mode === 'pinch') {
      gestureRef.current = {
        mode: 'pan',
        startDist: 0,
        startZoomOffset: zoomOffset,
        startPan: pan,
        startPoint: { x: e.touches[0].clientX, y: e.touches[0].clientY },
      };
    }
  }, [zoomOffset, pan]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      // Ignore clicks on zoom buttons inside toolbar
      if ((e.target as HTMLElement).closest('button')) return;
      gestureRef.current = {
        mode: 'pan',
        startDist: 0,
        startZoomOffset: zoomOffset,
        startPan: pan,
        startPoint: { x: e.clientX, y: e.clientY },
      };
      setIsInteracting(true);
    },
    [zoomOffset, pan]
  );

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    const g = gestureRef.current;
    if (g.mode !== 'pan') return;
    setPan({
      x: g.startPan.x + (e.clientX - g.startPoint.x),
      y: g.startPan.y + (e.clientY - g.startPoint.y),
    });
  }, []);

  const endMousePan = useCallback(() => {
    if (gestureRef.current.mode === 'pan') {
      gestureRef.current.mode = 'none';
      setIsInteracting(false);
    }
  }, []);

  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = -e.deltaY * 0.004;
        setZoomOffset((prev) => clampZoomOffset(prev + delta));
      }
    },
    [clampZoomOffset]
  );

  return {
    zoomOffset,
    setZoomOffset,
    pan,
    effectiveScale,
    isInteracting,
    isZoomedOrPanned,
    zoomIn,
    zoomOut,
    resetZoom,
    touchActionStyle: allowPageScrollWhenUnzoomed && !isZoomedOrPanned ? 'pan-y pinch-zoom' : 'none',
    gestureHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: onTouchEnd,
      onMouseDown,
      onMouseMove,
      onMouseUp: endMousePan,
      onMouseLeave: endMousePan,
      onWheel,
    },
  };
}
