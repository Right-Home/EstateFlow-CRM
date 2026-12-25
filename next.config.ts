import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  async rewrites(){return [{source:"/website",destination:"/website/index.html"}];},
};

export default nextConfig;
