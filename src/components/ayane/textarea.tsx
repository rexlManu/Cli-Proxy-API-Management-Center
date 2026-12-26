import * as React from 'react';
import { cn } from 'cn';

import { inputClassName } from '@/components/ayane/input';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(inputClassName, 'field-sizing-content min-h-18 py-2 leading-5', className)}
      {...props}
    />
  );
}

export { Textarea };
