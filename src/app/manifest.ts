import type { MetadataRoute } from "next";

/** Lets clients "Add to Home Screen": the suite then opens full screen, like a private app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bureau Twelve · Private Client Suite",
    short_name: "Bureau Twelve",
    description: "Private Client Suite",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f1e5",
    theme_color: "#0c241d",
    icons: [
      { src: "/app-icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
