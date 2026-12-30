import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Owners Only",
    short_name: "Owners Only",
    description: "Accounting and tax workspace",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b1020",
    theme_color: "#0b1020",
    icons: [
      { src: "/owners-only-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
    ]
  };
}
