"use client";

import Image from "next/image";
import { useState } from "react";

/** The photo inside a WatchFrame. If it fails to load (expired link, missing file), the quiet dial
 *  motif shows instead of a broken-image icon. */
export function FrameImage({ src, alt, style }: { src: string; alt: string; style: React.CSSProperties }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <DialMotif alt={alt} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" style={style} />
  );
}

export function DialMotif({ alt }: { alt: string }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-forest-900">
      <Image src="/brand/dial.png" alt={`${alt}: photograph to follow`} width={240} height={134} className="h-auto w-[26%] opacity-40" />
    </div>
  );
}
