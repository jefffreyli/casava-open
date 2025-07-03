import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-input flex min-h-[80px] w-full min-w-0 rounded-xl border-2 border-primary/30 bg-transparent px-3 py-2 text-base transition-colors outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm font-medium resize-none",
        "focus-visible:border-primary",
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
