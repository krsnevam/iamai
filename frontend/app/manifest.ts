import type { MetadataRoute } from "next";

/** Lets a phone or computer keep Frontier Path on its home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Frontier Path",
    short_name: "Frontier Path",
    description: "Understand how AI assistants work by playing with small working models. Free, no account.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#faf9f6",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
