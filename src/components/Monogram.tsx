import Image from "next/image";

/** The Bureau Twelve dial mark (hands and indices), from Andy's logo files. */
export function Monogram({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <Image src="/brand/dial.png" alt="" width={240} height={134} style={{ width: size, height: "auto" }} className={className} priority />
  );
}

/** Dial + wordmark lockup for the top bar. */
export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-4">
      <Monogram size={76} />
      <div className="leading-tight">
        <div className={`font-serif text-xl font-bold tracking-[0.08em] uppercase ${light ? "text-cream-50" : "text-ink"}`}>
          Bureau Twelve
        </div>
        <div className={`mt-1 text-[0.58rem] tracking-[0.38em] uppercase ${light ? "text-brass-300" : "text-brass-600"}`}>
          Luxury Timepieces
        </div>
      </div>
    </div>
  );
}

/** The full logo, as supplied: light version for green/dark backgrounds, dark version for cream. */
export function FullLogo({ light = false, width = 300, className = "" }: { light?: boolean; width?: number; className?: string }) {
  return (
    <Image
      src={light ? "/brand/logo-light.png" : "/brand/logo-dark.png"}
      alt="Bureau Twelve, Luxury Timepieces"
      width={1000}
      height={503}
      style={{ width, height: "auto" }}
      className={className}
      priority
    />
  );
}
