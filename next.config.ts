import type { NextConfig } from "next";
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import withSerwistInit from "@serwist/next";

// One revision per build, so the precached offline page and prayer times page
// are refreshed whenever a new version is deployed.
const revision = randomUUID();

// App icons + manifest from /public, each with a content hash as its revision.
// (Serwist ignores `globPublicPatterns` once `additionalPrecacheEntries` is set,
// so we list them ourselves — and deliberately NOT the 5 MB logo folder,
// splash screens, committee photos or the footer video.)
const publicDir = path.join(process.cwd(), "public");
const hashOf = (file: string) => createHash("md5").update(readFileSync(path.join(publicDir, file))).digest("hex");
const publicPrecache = [
  // Files only — sub-folders (e.g. icons/admin for the JMA Admin app) aren't precached.
  ...readdirSync(path.join(publicDir, "icons"), { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => `icons/${e.name}`),
  "manifest.json",
].map((file) => ({ url: `/${file}`, revision: hashOf(file) }));

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  // Registered by <PWAUpdatePrompt /> so we can show "New version available".
  register: false,
  // Never auto-reload when the connection comes back — it would wipe a
  // half-filled form (donations, quiz, project requests).
  reloadOnOnline: false,
  additionalPrecacheEntries: [
    ...publicPrecache,
    { url: "/~offline", revision },
    { url: "/prayer-times", revision },
  ],
});

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "buqsckldbvaezfbhwpqj.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
        pathname: "/vi/**",
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default withSerwist(nextConfig);
