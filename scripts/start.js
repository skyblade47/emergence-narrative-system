const { spawn } = require('child_process');
const path = require('path');

const projectPath = process.cwd();
const userDataDir = path.join(projectPath, 'data');

console.log(`Setting user data directory to: ${userDataDir}`);

const child = spawn(
  'node',
  [
    'node_modules/electron-vite/dist/cli.mjs',
    'dev',
    '--',
    '--user-data-dir=' + userDataDir
  ],
  {
    stdio: 'inherit',
    cwd: projectPath,
    env: {
      ...process.env,
      ELECTRON_USER_DATA_DIR: userDataDir
    }
  }
);

child.on('close', (code) => {
  process.exit(code);
});
