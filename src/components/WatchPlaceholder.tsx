import Image from "next/image";

/** Shown where a watch has no photograph yet: the Bureau Twelve dial, quietly, on green. */
export function WatchPlaceholder({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-forest-900">
      <Image src="/brand/dial.png" alt={`${label}: photograph to follow`} width={240} height={134} className="h-auto w-2/5 opacity-80" />
    </div>
  );
}
