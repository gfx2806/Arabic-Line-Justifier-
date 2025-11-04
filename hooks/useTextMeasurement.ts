import React, { useCallback, useRef, useEffect } from 'react';

export const useTextMeasurement = (fontFamily: string, fontSize: number, fontWeight: number) => {
  const measurementNodeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const node = document.createElement('span');
    node.style.position = 'absolute';
    node.style.visibility = 'hidden';
    node.style.whiteSpace = 'nowrap';
    node.style.height = 'auto';
    node.style.width = 'auto';
    document.body.appendChild(node);
    measurementNodeRef.current = node;

    return () => {
      if (measurementNodeRef.current) {
        document.body.removeChild(measurementNodeRef.current);
      }
    };
  }, []);

  const measureText = useCallback((text: string) => {
    if (measurementNodeRef.current) {
      measurementNodeRef.current.style.fontFamily = fontFamily;
      measurementNodeRef.current.style.fontSize = `${fontSize}px`;
      measurementNodeRef.current.style.fontWeight = `${fontWeight}`;
      measurementNodeRef.current.textContent = text;
      return measurementNodeRef.current.offsetWidth;
    }
    return 0;
  }, [fontFamily, fontSize, fontWeight]);

  return measureText;
};