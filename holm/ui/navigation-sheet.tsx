import React from 'react';
import { SheetContent as Content, SheetTitle } from '../../src/components/ui/sheet';
export { Sheet, SheetTrigger } from '../../src/components/ui/sheet';

export function SheetContent({children,...props}) {
  return <Content {...props} aria-describedby={undefined}><SheetTitle className="sr-only">Navigation</SheetTitle>{children}</Content>;
}
