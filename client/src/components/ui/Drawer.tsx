import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Drawer = DialogPrimitive.Root;
export const DrawerTrigger = DialogPrimitive.Trigger;
export const DrawerClose = DialogPrimitive.Close;

export const DrawerContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { title?: string }
>(({ className, children, title = 'Drawer', ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-charcoal/70 backdrop-blur-[2px]" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-card border-t border-border bg-surface shadow-card-hover focus:outline-none',
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <DialogPrimitive.Title className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
          {title}
        </DialogPrimitive.Title>
        <DialogPrimitive.Close
          aria-label="Close drawer"
          className="inline-flex h-11 w-11 items-center justify-center rounded-btn text-muted hover:bg-canvas hover:text-ink"
        >
          <X className="h-5 w-5" />
        </DialogPrimitive.Close>
      </div>
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));

DrawerContent.displayName = 'DrawerContent';
