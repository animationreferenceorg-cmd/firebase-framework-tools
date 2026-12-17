/** @type {import('next').NextConfig} */
const nextConfig = {
  // A separate output directory also avoids stale OneDrive build artifacts during profiling.
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  output: 'standalone',
  outputFileTracingIncludes: {
    '/api/plugins/download/*': [
      './public/downloads/animref_maya_plugin.zip',
      './public/downloads/animref_blender_addon.zip',
    ],
    '/api/plugins/updates': [
      './integrations/animo-maya/Animo_Data/Animo_AnimRef/*.py',
      './integrations/animref-blender/animref_blender_addon/*.py',
      './integrations/animref-blender/animref_blender_addon/blender_manifest.toml',
    ],
    '/downloads/[filename]': [
      './public/downloads/*.zip',
    ],
  },
  async headers() {
    return [
      {
        source: '/data/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, stale-while-revalidate=86400',
          },
        ],
      },
      // Next owns caching for its chunks: development URLs are mutable, while
      // production chunks have content hashes. An immutable override here kept
      // old development layouts in existing browsers and broke hydration.
      {
        source: '/api/video/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/((?!embed(?:/|$)).*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy-Report-Only',
            value: "default-src 'self' 'unsafe-inline' 'unsafe-eval' https: data: blob:;",
          },
        ],
      },
      {
        source: '/embed/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/downloads/animref_maya_plugin.zip',
          destination: '/api/plugins/download/maya',
        },
        {
          source: '/downloads/animref_blender_addon.zip',
          destination: '/api/plugins/download/blender',
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // Canonical Category Aliases (c_duplicate_titles)
      {
        source: '/category/walk',
        destination: '/category/walking',
        permanent: true,
      },
      {
        source: '/category/balance',
        destination: '/category/body-mechanics',
        permanent: true,
      },
      // HeyCatch channel attribution short links
      {
        source: '/:l([a-z0-9])',
        destination: '/?utm_source=heycatch&utm_campaign=:l',
        permanent: false,
      },
      // Main Hub & References Redirects
      {
        source: '/browse',
        destination: '/categories',
        permanent: true,
      },
      {
        source: '/browse/:path*',
        destination: '/category/:path*',
        permanent: true,
      },
      {
        source: '/categories/',
        destination: '/categories',
        permanent: true,
      },
      // SEO Category Redirects
      {
        source: '/run-cycle',
        destination: '/category/running-animation-reference',
        permanent: true,
      },
      {
        source: '/run-cycle/',
        destination: '/category/running-animation-reference',
        permanent: true,
      },
      {
        source: '/live-action',
        destination: '/category/live-action-reference',
        permanent: true,
      },
      {
        source: '/live-action/',
        destination: '/category/live-action-reference',
        permanent: true,
      },
      {
        source: '/eye-animations',
        destination: '/category/eye-animation-references',
        permanent: true,
      },
      {
        source: '/eye-animations/',
        destination: '/category/eye-animation-references',
        permanent: true,
      },
      {
        source: '/dreamworks',
        destination: '/category/dreamworks-animation-references',
        permanent: true,
      },
      {
        source: '/dreamworks/',
        destination: '/category/dreamworks-animation-references',
        permanent: true,
      },
      {
        source: '/jumping',
        destination: '/category/jumping-animation-reference',
        permanent: true,
      },
      {
        source: '/jumping/',
        destination: '/category/jumping-animation-reference',
        permanent: true,
      },
      {
        source: '/disney',
        destination: '/category/disney-animation-references',
        permanent: true,
      },
      {
        source: '/disney/',
        destination: '/category/disney-animation-references',
        permanent: true,
      },
    ];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'assets.reflix.dev',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.youtube.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'vimeo.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'public-files.gumroad.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'assets.gumroad.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'vz-79893c7f-720.b-cdn.net',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.cdninstagram.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.sakugabooru.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'sakugabooru.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      }
    ],
  },
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // !! WARN !!
    // Dangerously allow production builds to successfully complete even if
    // your project has type errors.
    // !! WARN !!
    ignoreBuildErrors: true,
  },
};

module.exports = nextConfig;
