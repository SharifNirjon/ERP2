import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The parent "Reqpo trial" folder has its own package-lock.json (from
  // unrelated sibling apps), which makes Turbopack misdetect the workspace root.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
