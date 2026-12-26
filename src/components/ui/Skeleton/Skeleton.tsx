import type { ComponentProps } from 'react';
import { Skeleton as AyaneSkeleton } from '@/components/ayane/skeleton';

interface SkeletonProps extends ComponentProps<'div'> {
  width?: number | string;
  height?: number | string;
}

/** A placeholder for a first load, sized by props. With utilities, use ayane's directly. */
export function Skeleton({ width, height, style, ...rest }: SkeletonProps) {
  return <AyaneSkeleton style={{ width, height, ...style }} {...rest} />;
}
