import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tree-shake MUI's named exports so we don't ship the whole library client-side.
  experimental: {
    optimizePackageImports: ["@mui/material", "@mui/icons-material", "@mui/lab"],
  },
};

export default nextConfig;
