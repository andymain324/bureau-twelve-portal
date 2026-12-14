import Image from "next/image";
import Link from "next/link";

/** The Bureau Twelve dial mark (hands and indices), from Andy's logo files. */
export function Monogram({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <Image src="/brand/dial.png" alt="" width={240} height={134} style={{ width: size, height: "auto" }} className={className} priority />
  );
}

/** Top-bar logo: Andy's full logo artwork, used as designed (no rebuilt text lockup). */
export function Wordmark({ light = false, href }: { light?: boolean; href?: string }) {
  const logo = <FullLogo light={light} width={190} />;
  return href ? (
    <Link href={href} aria-label="Bureau Twelve, home" className="block transition-opacity hover:opacity-85">
      {logo}
    </Link>
  ) : (
    logo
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
