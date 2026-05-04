import { useLayoutEffect, useRef, useState } from 'react';

type ElementSize = {
  width: number;
  height: number;
};

export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState<ElementSize>({
    width: 0,
    height: 0,
  });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const measure = () => {
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
      };

      setSize((current) => {
        if (
          current.width === next.width &&
          current.height === next.height
        ) {
          return current;
        }

        return next;
      });
    };

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  return { ref, size };
}
