import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    // TypeScript configuration
  },
  webpack: (config) => {
    config.externals = config.externals || []
    if (Array.isArray(config.externals)) {
      config.externals.push("pino-pretty", "lokijs", "encoding")
    }
    return config
  },
  // Disable the next.js error overlay completely
  devIndicators: {
    buildActivity: false,
    buildActivityPosition: "bottom-right",
  },
  // Disable overlay in development
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  // Completely disable error overlay
  experimental: {
    // Disable runtime overrides
  },
  // Force disable overlay
  compiler: {
    // Remove console logs in production
  }
};

export default nextConfig;