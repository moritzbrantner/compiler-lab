import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: "/compiler-lab",
  // Both are used from source, which needs no build when they are installed.
  transpilePackages: ["@moritzbrantner/charts", "@moritzbrantner/tables"],
  images: { unoptimized: true },
  // The committed programs and counts live beside the Rust crate that checks them.
  turbopack: { root: path.join(import.meta.dirname, "..") },
};

export default nextConfig;
