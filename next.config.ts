import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],
  experimental: {
    // Policy for Next.js security upgrade reminders and `next upgrade --agent`.
    agentUpgrade: "security",
  },
};

export default nextConfig;
