import React from "react";
import { cn } from "@/lib/utils";

interface RaisedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline";
}

export function RaisedButton({ className, variant = "primary", children, ...props }: RaisedButtonProps) {
  return (
    <div className="relative group inline-block">
      {/* Solid shadow layer */}
      <div 
        className={cn(
          "absolute inset-0 chamfer translate-y-1 transition-transform group-active:translate-y-0",
          variant === "primary" ? "bg-active/50" : 
          variant === "secondary" ? "bg-bkg-4" : 
          "bg-bkg-3"
        )} 
      />
      {/* Main button layer */}
      <button
        className={cn(
          "relative block w-full px-6 py-3 font-display uppercase tracking-[0.1em] text-sm font-semibold transition-transform active:translate-y-1 chamfer",
          variant === "primary" ? "bg-active text-active-foreground hover:bg-active/90" : 
          variant === "secondary" ? "bg-bkg-3 text-fgd-1 hover:bg-bkg-4" :
          "bg-transparent border border-bkg-4 text-fgd-2 hover:text-fgd-1 hover:border-bkg-3",
          className
        )}
        {...props}
      >
        {children}
      </button>
    </div>
  );
}
