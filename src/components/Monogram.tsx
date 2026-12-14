import Image from "next/image";

/** The Bureau Twelve dial mark (hands and indices), from Andy's logo files. */
export function Monogram({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <Image src="/brand/dial.png" alt="" width={240} height={134} style={{ width: size, height: "auto" }} className={className} priority />
  );
}

/** Top-bar logo: Andy's full logo artwork, used as designed (no rebuilt text lockup). */
export function Wordmark({ light = false }: { light?: boolean }) {
  return <FullLogo light={light} width={190} />;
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
