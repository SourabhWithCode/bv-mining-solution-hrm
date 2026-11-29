// ============================================================================
// PLAYWRIGHT GLOBAL TEARDOWN
// Runs once after all E2E tests
// ============================================================================

import { rmSync, existsSync } from 'fs';
import { resolve } from 'path';

async function globalTeardown(config) {
  console.log('🧹 Starting E2E global teardown...');

  try {
    // Clean up test artifacts if needed
    // Keep auth states for debugging, but clear any temporary files

    const tempDirs = [
      './tests/e2e/.auth/temp',
      './test-results/e2e-output/temp',
    ];

    for (const dir of tempDirs) {
      const fullPath = resolve(dir);
      if (existsSync(fullPath)) {
        rmSync(fullPath, { recursive: true, force: true });
        console.log(`🗑️ Cleaned up: ${dir}`);
      }
    }

    // Optionally clear the mock database
    // This would require access to the mock client

    console.log('✅ E2E global teardown complete');
  } catch (error) {
    console.error('⚠️ Teardown warning:', error.message);
    // Don't throw - teardown errors shouldn't fail the test run
  }
}

export default globalTeardown;