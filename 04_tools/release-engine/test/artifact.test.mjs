import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { materializeTarget, packageTarget } from '../src/artifact.mjs';
import { digest } from '../src/stable.mjs';

test('packages only existing changed files and records deletions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ai-delivery-artifact-'));
  await mkdir(join(root, 'public', 'media'), { recursive: true });
  await writeFile(join(root, 'public', 'media', 'new.webp'), 'new');
  const adapter = {
    project: 'fixture',
    projectRoot: root,
    targets: {
      media: {
        kind: 'content',
        artifactInputs: [{ source: 'public/media', destination: 'content', changedOnly: true }],
        criticalFiles: [],
      },
    },
  };
  const run = join(root, 'run');
  const evidence = await materializeTarget(adapter, 'media', run, [
    { status: 'A', path: 'public/media/new.webp', sourcePath: null },
    { status: 'D', path: 'public/media/old.webp', sourcePath: null },
  ]);
  assert.equal(await readFile(join(evidence.directory, 'content', 'new.webp'), 'utf8'), 'new');
  assert.deepEqual(evidence.deletions, ['content/old.webp']);

  const plan = { lane: 'A0', to: { sha: 'a'.repeat(40) }, planDigest: digest({ test: true }) };
  const artifact = await packageTarget(adapter, plan, evidence, run, join(root, 'artifacts'));
  assert.deepEqual(artifact.deletions, ['content/old.webp']);
  assert.match(artifact.archive.sha256, /^sha256:[a-f0-9]{64}$/);
  assert.match(artifact.manifestDigest, /^sha256:[a-f0-9]{64}$/);
  const storedManifest = JSON.parse(await readFile(artifact.manifestPath, 'utf8'));
  assert.equal(storedManifest.archive.path, undefined);

  const reused = await packageTarget(adapter, plan, evidence, run, join(root, 'artifacts'));
  assert.equal(reused.archive.path, artifact.archive.path);
  assert.equal(reused.archive.sha256, artifact.archive.sha256);
  assert.equal(reused.manifestDigest, artifact.manifestDigest);
});
