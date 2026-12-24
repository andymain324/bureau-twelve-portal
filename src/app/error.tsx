"use client";

import { useEffect } from "react";
import { QuietPage, quietAction } from "@/components/QuietPage";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <QuietPage
      title="A moment, please."
      action={
        <button type="button" onClick={() => window.location.reload()} className={quietAction}>
          Try again
        </button>
      }
    >
      Something interrupted this page. If it happens again, please let us know.
    </QuietPage>
  );
}
