import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    // Test environment
    environment: 'jsdom',

    // Enable globals (describe, it, expect, vi, beforeEach, etc.)
    globals: true,

    // Setup files run before each test file
    setupFiles: [
      './tests/setup/global-setup.js',
    ],

    // Include patterns for test files
    include: [
      'tests/unit/**/*.test.js',
    ],

    // Exclude patterns
    exclude: [
      'tests/e2e/**',
      'node_modules/**',
      'dist/**',
      '.git/**',
    ],

    // Test timeout
    testTimeout: 10000,
    hookTimeout: 10000,

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      exclude: [
        'tests/**',
        'assets/**',
        '*.config.js',
        '*.html',
        'database/**',
        'coverage/**',
      ],
      thresholds: {
        lines: 50,
        functions: 50,
        branches: 40,
        statements: 50,
      },
    },

    // Reporter configuration
    reporter: ['verbose', 'json', 'html'],
    outputFile: {
      json: './test-results/unit-results.json',
      html: './test-results/unit-report.html',
    },

    // Mock configuration
    mockReset: true,
    clearMocks: true,
    restoreMocks: true,

    // Sequence configuration for parallel runs
    sequence: {
      shuffle: true,
    },

    // Watch mode configuration
    watch: false,

    // Pass browser globals to test files
    browser: {
      enabled: false,
      provider: 'playwright',
      instances: [
        { browser: 'chromium' },
      ],
    },

    // Alias configuration for imports
    alias: {
      '@': resolve(__dirname, './assets'),
      '@tests': resolve(__dirname, './tests'),
      '@mocks': resolve(__dirname, './tests/mocks'),
      '@fixtures': resolve(__dirname, './tests/fixtures'),
    },

    // Isolate tests
    isolate: true,

    // Pool options
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: false,
      },
    },
  },

  // Resolve configuration
  resolve: {
    alias: {
      '@': resolve(__dirname, './assets'),
      '@tests': resolve(__dirname, './tests'),
      '@mocks': resolve(__dirname, './tests/mocks'),
      '@fixtures': resolve(__dirname, './tests/fixtures'),
    },
  },

  // Define global constants
  define: {
    'process.env.NODE_ENV': '"test"',
    'process.env.VITE_SUPABASE_URL': '"https://test.supabase.co"',
    'process.env.VITE_SUPABASE_ANON_KEY': '"test-anon-key"',
  },
});