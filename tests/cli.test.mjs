import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

function runCli(args, options = {}) {
  const env = { ...process.env, ...options.env };
  delete env.DOTENV_CONFIG_QUIET;
  return spawnSync(process.execPath, [fileURLToPath(new URL('../dist/index.js', import.meta.url)), ...args], {
    cwd: options.cwd ?? process.cwd(),
    encoding: 'utf8',
    env,
  });
}

test('prints help when launched as an executable module', () => {
  const result = runCli(['--help']);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Usage: github-artifacts/);
  assert.match(result.stdout, /analyze/);
  assert.match(result.stdout, /repo/);
  assert.doesNotMatch(result.stdout + result.stderr, /injected env|\[dotenv/);
});

test('prints the CLI version', () => {
  const result = runCli(['--version']);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), '1.0.0');
});

test('keeps startup quiet when a .env file is present', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'github-artifacts-cli-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, '.env'), 'GITHUB_TOKEN=test-token\n');

  const result = runCli(['--version'], { cwd });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), '1.0.0');
  assert.equal(result.stderr, '');
});

test('reports missing authentication without dotenv startup logging', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'github-artifacts-cli-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  for (const args of [['analyze'], ['repo', 'owner', 'repo']]) {
    const result = runCli(args, { cwd, env: { GITHUB_TOKEN: '' } });

    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /GitHub token is required/);
    assert.doesNotMatch(result.stderr, /injected env|\[dotenv/);
  }
});
