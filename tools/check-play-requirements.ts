import { auditPlayRequirements } from '../src/core/playRequirements';

const report = auditPlayRequirements(process.cwd(), true);
for (const c of report.checks) {
  const icon = c.passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] ${c.id}: ${c.detail}`);
}

if (report.failures.length > 0) {
  console.error(`\nGoogle Play Product Requirements check failed (${report.failures.length} issue(s)).`);
  process.exit(1);
}

console.log(`\nGoogle Play Product Requirements check passed (${report.checks.length} checks).`);
