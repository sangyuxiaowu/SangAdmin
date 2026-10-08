import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDirectory = fileURLToPath(new URL('..', import.meta.url));
const distDirectory = join(frontendDirectory, 'dist');
const gatewayDirectory = resolve(frontendDirectory, '..', 'Gateways', 'Template.ApiGateway');

if (!existsSync(join(gatewayDirectory, 'Template.ApiGateway.csproj'))) {
  console.log('Standalone frontend: gateway asset sync skipped.');
} else {
  const webRoot = join(gatewayDirectory, 'wwwroot');
  if (!existsSync(join(distDirectory, 'index.html'))) {
    throw new Error('Frontend build output is missing index.html.');
  }
  mkdirSync(webRoot, { recursive: true });
  for (const entry of readdirSync(distDirectory)) {
    if (entry !== 'index.html') {
      cpSync(join(distDirectory, entry), join(webRoot, entry), { recursive: true });
    }
  }
  copyFileSync(join(distDirectory, 'index.html'), join(webRoot, 'index.html'));
  console.log('Frontend build synced to gateway wwwroot. Existing hashed assets preserved.');
}