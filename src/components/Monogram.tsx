import Image from "next/image";
import Link from "next/link";

/** The Bureau Twelve dial mark (hands and indices), from Andy's logo files. */
export function Monogram({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <Image src="/brand/dial.png" alt="" width={240} height={134} style={{ width: size, height: "auto" }} className={className} priority />
  );
}

/** Top-bar logo: the wordmark + tagline band cropped straight from Andy's logo artwork
 *  (public/brand/wordmark-*.png), so the slim header stays as designed. */
export function Wordmark({ light = false, href, width = 150 }: { light?: boolean; href?: string; width?: number }) {
  const logo = (
    <Image
      src={light ? "/brand/wordmark-light.png" : "/brand/wordmark-dark.png"}
      alt="Bureau Twelve, Luxury Timepieces"
      width={1008}
      height={181}
      style={{ width, height: "auto" }}
      priority
    />
  );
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
