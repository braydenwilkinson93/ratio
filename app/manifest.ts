import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ratio",
    short_name: "Ratio",
    description: "Independent civic discussion in Corydon, Indiana. Vote, consider competing arguments, and vote again.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f2e9",
    theme_color: "#194c3b"
  };
}
