import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Las fotos desde el celular del perforador pesan varios MB.
    serverActions: { bodySizeLimit: "60mb" },
  },
};

export default nextConfig;
