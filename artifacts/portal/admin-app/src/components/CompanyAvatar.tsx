import { Building2Icon } from "lucide-react";
import { useState } from "react";

interface CompanyAvatarProps {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
}

export function CompanyAvatar({
  src,
  name,
  size = 32,
  className = "",
}: CompanyAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const showFallback = !src || imgError;

  const iconSize = Math.round(size * 0.5);
  const radius = size >= 40 ? "rounded-xl" : "rounded-lg";

  return (
    <div
      className={`flex-shrink-0 overflow-hidden flex items-center justify-center ${radius} ${className}`}
      style={{
        width: size,
        height: size,
        background: showFallback ? "#F1F5F9" : undefined,
        border: showFallback ? "1px solid #E2E8F0" : undefined,
      }}
      title={name}
    >
      {showFallback ? (
        <Building2Icon
          style={{ width: iconSize, height: iconSize, color: "#64748B" }}
        />
      ) : (
        <img
          src={src}
          alt={name}
          className="w-full h-full object-contain"
          onError={() => setImgError(true)}
        />
      )}
    </div>
  );
}
