import { DialMotif, FrameImage } from "@/components/FrameImage";

/** The one way a watch photo is shown anywhere in the portal: a fixed-ratio opening inside a
 *  warm cream matte, photo cropped to fill. Client photos vary wildly, so the frame does the work.
 *  `focus` is the crop centre (0–100, set by Andy in admin); `zoom` scales in for a tighter crop. */
export function WatchFrame({
  src,
  alt,
  focus,
  zoom = 1,
  ratio = "aspect-[4/5]",
  matte = "p-[7%]",
  className = "",
}: {
  src?: string | null;
  alt: string;
  focus?: { x: number; y: number } | null;
  zoom?: number;
  ratio?: string;
  matte?: string;
  className?: string;
}) {
  const pos = `${focus?.x ?? 50}% ${focus?.y ?? 50}%`;
  return (
    <div className={`bg-cream-100 ${matte} shadow-[inset_0_0_0_1px_rgba(169,142,112,0.25)] ${className}`}>
      <div className={`relative ${ratio} overflow-hidden ${src ? "bg-cream-200" : "bg-forest-900"} shadow-[0_0_0_1px_rgba(169,142,112,0.2)]`}>
        {src ? (
          <FrameImage
            src={src}
            alt={alt}
            style={{ objectPosition: pos, transform: zoom !== 1 ? `scale(${zoom})` : undefined, transformOrigin: pos }}
          />
        ) : (
          <DialMotif alt={alt} />
        )}
      </div>
    </div>
  );
}
