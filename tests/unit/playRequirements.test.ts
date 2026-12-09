import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditPlayRequirements } from '../../src/core/playRequirements';

describe('Google Play Product Requirements compliance', () => {
  const rootDir = path.resolve(import.meta.dirname, '../..');
  const report = auditPlayRequirements(rootDir, true);

  it('passes all Android SDK, R8/DEX, edge-to-edge, manifest, and memory lifecycle checks', () => {
    expect(report.checks.length).toBeGreaterThanOrEqual(11);
    expect(report.failures).toEqual([]);
  });
});
