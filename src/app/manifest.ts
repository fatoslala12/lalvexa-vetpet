import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LalVexa VetPet",
    short_name: "VetPet",
    description: "Portali i pronarëve të kafshëve.",
    start_url: "/portali",
    display: "standalone",
    background_color: "#f7f1e8",
    theme_color: "#1f6b5c",
    lang: "sq",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
