import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    allowedDevOrigins: [
        "*.local",
        "192.168.*.*",
        "10.*.*.*",
        "172.*.*.*"
    ],
    experimental: {
        agentUpgrade: "security",
        // Thousands of icons behind one index: only the ones imported get loaded
        optimizePackageImports: ["@hugeicons/core-free-icons"],
    },
};

export default nextConfig;
