import { useState } from "react";

interface LazyImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  style?: React.CSSProperties;
  containerStyle?: React.CSSProperties;
  objectFit?: "contain" | "cover" | "fill" | "none" | "scale-down";
  aspectRatio?: string;
  isHoverable?: boolean;
  loading?: "lazy" | "eager";
  width?: number;
  height?: number;
}

/**
 * LazyImage component for consistent image loading behavior across the site
 * Uses native lazy loading so images remain available before hydration.
 */
export default function LazyImage({
  src,
  alt,
  className = "",
  containerClassName = "",
  style = {},
  containerStyle = {},
  objectFit = "contain",
  aspectRatio,
  isHoverable = false,
  loading = "lazy",
  width,
  height,
}: LazyImageProps) {
  const [error, setError] = useState(false);

  const handleLoad = () => {
    setError(false);
  };

  const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setError(true);
    if (!e.currentTarget.src.includes("?v=")) {
      e.currentTarget.src = src + `?v=${Date.now()}`;
    }
  };

  const containerStyles: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    ...containerStyle,
    ...(aspectRatio && { aspectRatio }),
  };

  const imageStyles: React.CSSProperties = {
    objectFit,
    maxHeight: "100%",
    height: "auto",
    ...style,
  };

  return (
    <div
      className={`${containerClassName} ${error ? "bg-gray-200 dark:bg-gray-700" : ""} flex items-center justify-center w-full overflow-hidden`}
      style={containerStyles}
    >
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding="async"
        className={`${className} ${isHoverable ? "group-hover:scale-105 transition-transform duration-300" : ""}`}
        onLoad={handleLoad}
        onError={handleError}
        style={imageStyles}
      />
    </div>
  );
}
