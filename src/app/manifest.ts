import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LalVexa VetPet",
    short_name: "VetPet",
    description: "Teknologji për një kujdes më të mirë.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F7F9FC",
    theme_color: "#0D766E",
    lang: "sq",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Paneli", url: "/paneli" },
      { name: "Kalendari", url: "/takimet" },
      { name: "Kafshët", url: "/pacientet" },
    ],
  };
}
