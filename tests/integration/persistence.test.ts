import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { create, detail, login, origin, profile, register, setOrigin } from '../support';

const docker = spawnSync('docker', ['compose', 'version']).status === 0 &&
  spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0;
const project = 'bulletin-test-' + randomUUID();
const environment = { ...process.env, JWT_SECRET: randomUUID(), PORT: '0' };

function compose(...args: string[]) {
  return execFileSync('docker', ['compose', '-p', project, '-f', 'compose.yaml', '-f', '-', ...args], {
    env: environment,
    encoding: 'utf8',
    input: `services:\n  api:\n    image: ${project}:local\n`,
    stdio: ['pipe', 'pipe', 'inherit'],
  }).trim();
}

function start(...options: string[]) {
  compose('up', '-d', '--wait', ...options);
  setOrigin('http://' + compose('port', 'api', '3000'));
}

it.skipIf(!docker)('preserves the user and announcement when the container is recreated', async ({ onTestFinished }) => {
  onTestFinished(() => { compose('down', '--volumes', '--rmi', 'all'); });
  start('--build');
  const credentials = profile();
  const session = await register(credentials);
  const ad = await create(session.accessToken);
  expect(await detail(ad.id)).toEqual(ad);

  const originalContainer = compose('ps', '-q', 'api');
  compose('down');
  start();

  expect(compose('ps', '-q', 'api')).not.toBe(originalContainer);
  expect(await detail(ad.id)).toEqual(ad);
  expect((await login(credentials)).user).toEqual(session.user);
  const docs = await fetch(origin + '/api-docs/');
  expect(docs.status).toBe(200);
  expect(await docs.text()).toContain('swagger-ui');
}, 300_000);
