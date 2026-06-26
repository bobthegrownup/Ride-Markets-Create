import React from "react";
import * as PhosphorIcons from "@phosphor-icons/react";

interface IconProps extends PhosphorIcons.IconProps {
  name: keyof typeof PhosphorIcons;
}

export function Icon({ name, ...props }: IconProps) {
  // @ts-ignore - Dynamic key access
  const PhosphorIcon = PhosphorIcons[name] as React.ElementType;
  if (!PhosphorIcon) return null;
  return <PhosphorIcon {...props} />;
}
