import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "Voca", short_name: "Voca", description: "Talk about your class. Voca writes it down.", start_url: "/", display: "standalone", background_color: "#ece6dd", theme_color: "#ece6dd", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
