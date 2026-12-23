import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: "/compiler-lab",
  images: { unoptimized: true },
  // The committed programs and costs live beside the Rust crate that checks them.
  turbopack: { root: path.join(import.meta.dirname, "..") },
};

export default nextConfig;
