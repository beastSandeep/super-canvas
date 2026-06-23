const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;

// Enable JSON request body parsing
app.use(express.json());

// Set up Pug template engine
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
app.use('/what_is_code_clone', express.static(path.join(__dirname, 'what_is_code_clone')));
app.use('/combinations_clone', express.static(path.join(__dirname, 'combinations_clone')));

// Detect active Scenes script (favoring TS over JS)
let SCENE_FILE_PATH = path.join(__dirname, 'Scenes.ts');
if (!fs.existsSync(SCENE_FILE_PATH)) {
  SCENE_FILE_PATH = path.join(__dirname, 'Scenes.js');
}

let lastClientWriteTime = 0;

// Ensure scenes directory exists
const SCENES_DIR = path.join(__dirname, 'scenes');
if (!fs.existsSync(SCENES_DIR)) {
  fs.mkdirSync(SCENES_DIR, { recursive: true });
}

// Ensure pre-created default scenes (checking for TS versions)
const introScenePath = path.join(SCENES_DIR, 'intro.js');
const introSceneTSPath = path.join(SCENES_DIR, 'intro.ts');
if (!fs.existsSync(introScenePath) && !fs.existsSync(introSceneTSPath)) {
  fs.writeFileSync(introSceneTSPath, `import { Scene, Text } from '../library';

const scene = new Scene();

const title = new Text({
    text: 'Manim JS Sequencer',
    x: 0,
    y: 0,
    size: 44,
    fill: '#ff4b4b',
    opacity: 0
});
scene.add(title);

title.animate({ opacity: 1, scale: 1.2 }, { duration: 1.5 });
title.animate({ y: -100 }, { duration: 1.0 });

export default scene;`, 'utf8');
}

const shapesScenePath = path.join(SCENES_DIR, 'shapes.js');
const shapesSceneTSPath = path.join(SCENES_DIR, 'shapes.ts');
if (!fs.existsSync(shapesScenePath) && !fs.existsSync(shapesSceneTSPath)) {
  fs.writeFileSync(shapesSceneTSPath, `import { Scene, Circle, Rect } from '../library';

const scene = new Scene();

const circle = new Circle({
    x: -200,
    y: 0,
    radius: 70,
    fill: '#33a6ff'
});
scene.add(circle);

const rect = new Rect({
    x: 300,
    y: 0,
    width: 140,
    height: 140,
    fill: '#eab308'
});
scene.add(rect);

circle.animate({ x: 0, scale: 1.3 }, { duration: 1.5 });
rect.animate({ x: 0, rotation: 180 }, { duration: 1.5, delay: -1.5 });

export default scene;`, 'utf8');
}

const shaderScenePath = path.join(SCENES_DIR, 'shader.js');
const shaderSceneTSPath = path.join(SCENES_DIR, 'shader.ts');
if (!fs.existsSync(shaderScenePath) && !fs.existsSync(shaderSceneTSPath)) {
  fs.writeFileSync(shaderSceneTSPath, `import { Scene, ShaderNode } from '../library';

const scene = new Scene();

const shader = new ShaderNode({
  x: 0,
  y: 0,
  width: 300,
  height: 300,
  fragmentShader: \`precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
varying vec2 v_texCoord;
void main() {
    vec2 uv = v_texCoord - vec2(0.5);
    float dist = length(uv);
    float color = sin(dist * 20.0 - u_time * 5.0) * 0.5 + 0.5;
    gl_FragColor = vec4(color * 0.5, color * 0.8, color, 1.0);
}\`
});
scene.add(shader);

shader.animate({ scale: 1.2, rotation: 90 }, { duration: 2.0 });

export default scene;`, 'utf8');
}

// Master default template for Scenes.ts
const MASTER_DEFAULT_CODE = `import { Project } from './library';
import intro from './scenes/intro.js';
import shapes from './scenes/shapes.js';
import shader from './scenes/shader.js';

const project = new Project();
project.add(intro);
project.add(shapes);
project.add(shader);

export default project;`;

if (!fs.existsSync(SCENE_FILE_PATH) && !fs.existsSync(path.join(__dirname, 'Scenes.js'))) {
  fs.writeFileSync(SCENE_FILE_PATH, MASTER_DEFAULT_CODE, 'utf8');
}

// Micro-bundler supporting recursive TS transpilation
function bundleFile(filePath, visited = new Set()) {
  const queryIndex = filePath.indexOf('?');
  const query = queryIndex !== -1 ? filePath.substring(queryIndex) : '';
  const cleanPath = queryIndex !== -1 ? filePath.substring(0, queryIndex) : filePath;

  const resolvedPath = path.resolve(cleanPath);
  if (visited.has(resolvedPath)) {
    throw new Error(`Circular dependency detected: ${filePath}`);
  }
  visited.add(resolvedPath);

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  // Handle ?raw queries or .glsl files as raw strings
  if (query === '?raw' || resolvedPath.endsWith('.glsl')) {
    const rawContent = fs.readFileSync(resolvedPath, 'utf8');
    return `return ${JSON.stringify(rawContent)};`;
  }

  // Handle standard media/asset files as URL path strings
  const ext = path.extname(resolvedPath).toLowerCase();
  const assetExtensions = ['.svg', '.png', '.jpg', '.jpeg', '.gif', '.mp4', '.webm', '.wav', '.mp3', '.ogg', '.ttf', '.woff', '.woff2'];
  if (assetExtensions.includes(ext)) {
    const relPath = path.relative(__dirname, resolvedPath).replace(/\\/g, '/');
    return `return "/${relPath}";`;
  }

  let content = fs.readFileSync(resolvedPath, 'utf8');

  // Transpile TypeScript code dynamically if target is .ts
  if (resolvedPath.endsWith('.ts')) {
    const ts = require('typescript');
    content = ts.transpileModule(content, {
      compilerOptions: { 
        module: ts.ModuleKind.ESNext, 
        target: ts.ScriptTarget.ES2020,
        removeComments: false
      }
    }).outputText;
  }

  // Strip relative imports referencing the library
  content = content.replace(/import\s+\{[^}]+\}\s+from\s+['"][^'"]*library[^'"]*['"];?/g, (match) => {
    return `// ${match}`;
  });

  // Resolve imports recursively and wrap inside IIFEs
  const importRegex = /import\s+(\w+)\s+from\s+['"](\.\.?\/[^'"]+)['"];?/g;
  content = content.replace(importRegex, (match, varName, relativePath) => {
    const dir = path.dirname(resolvedPath);
    let childPath = path.join(dir, relativePath);
    
    // Check and strip query parameter from childPath for existence check
    const qIdx = childPath.indexOf('?');
    const qPart = qIdx !== -1 ? childPath.substring(qIdx) : '';
    let cleanChildPath = qIdx !== -1 ? childPath.substring(0, qIdx) : childPath;
    
    // Resolve TS vs JS vs Extensionless imports
    if (cleanChildPath.endsWith('.js')) {
      const tsPath = cleanChildPath.slice(0, -3) + '.ts';
      if (fs.existsSync(tsPath)) {
        cleanChildPath = tsPath;
      }
    } else if (cleanChildPath.endsWith('.ts')) {
      // no-op
    } else {
      if (fs.existsSync(cleanChildPath + '.ts')) {
        cleanChildPath += '.ts';
      } else if (fs.existsSync(cleanChildPath + '.js')) {
        cleanChildPath += '.js';
      }
    }
    
    childPath = cleanChildPath + qPart;
    
    const bundledChild = bundleFile(childPath, visited);
    return `const ${varName} = (() => {
const result = (() => {
${bundledChild}
})();
if (result) result.name = "${varName}";
return result;
})();`;
  });

  // Replace default exports with direct returns
  content = content.replace(/export\s+default\s+([^;]+);?/g, 'return $1;');

  return content;
}

// GET API to list all scene and entry files
app.get('/api/scenes', (req, res) => {
  const files = [];
  if (fs.existsSync(path.join(__dirname, 'Scenes.ts'))) {
    files.push('Scenes.ts');
  } else {
    files.push('Scenes.js');
  }
  if (fs.existsSync(SCENES_DIR)) {
    const list = fs.readdirSync(SCENES_DIR).filter(f => f.endsWith('.js') || f.endsWith('.ts'));
    list.forEach(f => files.push(`scenes/${f}`));
  }
  res.json({ files });
});

// POST API to create a new scene file
app.post('/api/create-scene', (req, res) => {
  const { file } = req.body;
  if (!file) {
    return res.status(400).json({ success: false, message: 'File parameter is required.' });
  }

  const targetPath = path.resolve(__dirname, file);
  if (!targetPath.startsWith(__dirname)) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  const scenesDir = path.dirname(targetPath);
  if (!fs.existsSync(scenesDir)) {
    fs.mkdirSync(scenesDir, { recursive: true });
  }

  if (fs.existsSync(targetPath)) {
    return res.status(400).json({ success: false, message: 'File already exists.' });
  }

  const isTS = targetPath.endsWith('.ts');
  const defaultContent = `import { Scene, Circle, Rect, Text, Line } from '../library';

const scene = new Scene();

// Add your scene logic here!

export default scene;`;

  fs.writeFileSync(targetPath, defaultContent, 'utf8');
  res.json({ success: true, message: `Scene ${file} created successfully.` });
});

// GET API to load the active scene or master file
app.get('/api/code', (req, res) => {
  const defaultFile = fs.existsSync(path.join(__dirname, 'Scenes.ts')) ? 'Scenes.ts' : 'Scenes.js';
  const file = req.query.file || defaultFile;
  const targetPath = path.resolve(__dirname, file);
  
  if (!targetPath.startsWith(__dirname)) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  if (!fs.existsSync(targetPath)) {
    return res.status(404).json({ success: false, message: 'File not found.' });
  }

  const content = fs.readFileSync(targetPath, 'utf8');
  res.json({ code: content });
});

// POST API to save the script to the active file
app.post('/api/code', (req, res) => {
  const defaultFile = fs.existsSync(path.join(__dirname, 'Scenes.ts')) ? 'Scenes.ts' : 'Scenes.js';
  const file = req.query.file || req.body.file || defaultFile;
  const { code } = req.body;
  const targetPath = path.resolve(__dirname, file);

  if (!targetPath.startsWith(__dirname)) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  if (code !== undefined) {
    lastClientWriteTime = Date.now();
    fs.writeFileSync(targetPath, code, 'utf8');
    res.json({ success: true, message: `File ${file} saved successfully!` });
  } else {
    res.status(400).json({ success: false, message: 'Invalid payload: code is required.' });
  }
});

// GET API to bundle project components starting at Scenes.ts/Scenes.js
app.get('/api/bundle', (req, res) => {
  try {
    let entryPath = path.join(__dirname, 'Scenes.ts');
    if (!fs.existsSync(entryPath)) {
      entryPath = path.join(__dirname, 'Scenes.js');
    }
    const bundledCode = bundleFile(entryPath);
    res.json({ success: true, code: bundledCode });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Render main page
app.get('/', (req, res) => {
  res.render('index');
});

// WebSocket connection for live-reloading
let clients = [];
wss.on('connection', (ws) => {
  clients.push(ws);
  ws.on('close', () => {
    clients = clients.filter(c => c !== ws);
  });
});

// Broadcast reload to all clients
function broadcastReload() {
  console.log('File changed! Broadcasting reload to clients...');
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send('reload');
    }
  });
}

// Watch directory and scene files for changes
const watchDirs = [
  path.join(__dirname, 'views'),
  path.join(__dirname, 'public'),
  path.join(__dirname, 'scenes')
];

watchDirs.forEach(dir => {
  if (fs.existsSync(dir)) {
    fs.watch(dir, { recursive: true }, (eventType, filename) => {
      if (filename) {
        if (filename.endsWith('~') || filename.startsWith('.')) return;
        if (this.debounceTimeout) clearTimeout(this.debounceTimeout);
        this.debounceTimeout = setTimeout(() => {
          broadcastReload();
        }, 100);
      }
    });
  }
});

// Watch root Scenes.ts and Scenes.js files specifically
const watchScenePaths = [
  path.join(__dirname, 'Scenes.ts'),
  path.join(__dirname, 'Scenes.js')
];

watchScenePaths.forEach(scenePath => {
  if (fs.existsSync(scenePath)) {
    fs.watch(scenePath, (eventType) => {
      if (Date.now() - lastClientWriteTime < 1000) {
        return;
      }
      if (this.sceneDebounceTimeout) clearTimeout(this.sceneDebounceTimeout);
      this.sceneDebounceTimeout = setTimeout(() => {
        broadcastReload();
      }, 150);
    });
  }
});

server.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(` Beast Canvas Server running at http://localhost:${PORT}`);
  console.log(` Live Reloading is active. Watch details:`);
  console.log(` - Views: ${watchDirs[0]}`);
  console.log(` - Public: ${watchDirs[1]}`);
  console.log(` - Scenes: ${watchDirs[2]}`);
  console.log(` - Animation File: ${SCENE_FILE_PATH}`);
  console.log(`==================================================`);
});
