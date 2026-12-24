import Link from "next/link";
import { QuietPage, quietAction } from "@/components/QuietPage";

export default function NotFound() {
  return (
    <QuietPage title="There’s nothing at this address." action={<Link href="/" className={quietAction}>Return to your suite</Link>}>
      The page may have moved, or the link may be incomplete.
    </QuietPage>
  );
}
