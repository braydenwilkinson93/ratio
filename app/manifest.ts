import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ratio",
    short_name: "Ratio",
    description: "CenterPoint's bill jumped from $177 to $221/month. Five anonymous questions — make your voice count in Spencer County.",
    start_url: "/",
    display: "standalone",
    background_color: "#071b29",
    theme_color: "#1677ff"
  };
}
