#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import axios from 'axios';
import { spawn } from 'child_process';
import { writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import http from 'http';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const VOICEVOX_ENDPOINT = process.env.VOICEVOX_ENDPOINT || 'http://localhost:50021';
const MASCOT_PORT = 18920;
const MASCOT_APP_DIR = join(__dirname, '..', 'mascot-app');

// --- Mascot launcher ---
function launchMascotIfNeeded() {
  return new Promise((resolve) => {
    const checkReq = http.request(
      { hostname: '127.0.0.1', port: MASCOT_PORT, path: '/stop', method: 'POST', timeout: 500 },
      () => { resolve(); }
    );
    checkReq.on('error', () => {
      // Mascot not running, launch it
      const npxPath = join(dirname(process.execPath), 'npx');
      const mascot = spawn(npxPath, ['electron', MASCOT_APP_DIR], {
        cwd: MASCOT_APP_DIR,
        detached: true,
        stdio: 'ignore',
        env: { ...process.env },
      });
      mascot.unref();
      console.error('Mascot app launched');
      resolve();
    });
    checkReq.end();
  });
}

// --- Mascot notification ---
function notifyMascot(durationMs) {
  try {
    const postData = JSON.stringify({ duration: durationMs });
    const req = http.request({
      hostname: '127.0.0.1',
      port: MASCOT_PORT,
      path: '/speak',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout: 500,
    }, () => {});
    req.on('error', () => {});
    req.write(postData);
    req.end();
  } catch (e) { /* mascot not running */ }
}

// --- Audio playback ---
function playAudio(audioData) {
  return new Promise((resolve, reject) => {
    const tempFilePath = join(tmpdir(), `voicevox_${Date.now()}.wav`);
    const audioBuffer = Buffer.from(audioData);
    writeFileSync(tempFilePath, audioBuffer);

    // Estimate duration from WAV data
    const wavDataSize = audioBuffer.length - 44;
    const durationMs = Math.round((wavDataSize / (24000 * 2)) * 1000);

    let command, args;
    switch (process.platform) {
      case 'darwin':
        command = 'afplay';
        args = [tempFilePath];
        break;
      case 'linux':
        command = 'aplay';
        args = [tempFilePath];
        break;
      case 'win32':
        command = 'powershell';
        args = ['-c', `(New-Object Media.SoundPlayer "${tempFilePath}").PlaySync()`];
        break;
      default:
        unlinkSync(tempFilePath);
        reject(new Error(`Unsupported platform: ${process.platform}`));
        return;
    }

    const player = spawn(command, args);

    // Notify mascot when audio actually starts playing
    player.on('spawn', () => {
      notifyMascot(durationMs);
    });

    player.on('close', (code) => {
      try { unlinkSync(tempFilePath); } catch (e) {}
      if (code === 0) resolve();
      else reject(new Error(`Audio playback failed with code: ${code}`));
    });

    player.on('error', (error) => {
      try { unlinkSync(tempFilePath); } catch (e) {}
      reject(new Error(`Audio playback error: ${error.message}`));
    });
  });
}

// --- VOICEVOX speak ---
async function speak(text, speaker, speedScale) {
  const client = axios.create({ baseURL: VOICEVOX_ENDPOINT, timeout: 30000 });

  const queryResponse = await client.post('/audio_query', null, {
    params: { text, speaker },
  });
  const audioQuery = queryResponse.data;

  if (speedScale !== undefined) {
    audioQuery.speedScale = speedScale;
  }

  const synthesisResponse = await client.post('/synthesis', audioQuery, {
    params: { speaker },
    responseType: 'arraybuffer',
  });

  await playAudio(synthesisResponse.data);
}

// --- MCP Server ---
const server = new Server(
  { name: 'claude-mascot', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'speak',
      description: 'VOICEVOXでテキストを読み上げます（デスクトップマスコットが口パク連動します）',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: '読み上げるテキスト' },
          speaker: { type: 'number', description: '話者ID(VOICEVOXの話者番号)' },
          speedScale: {
            type: 'number',
            description: '読み上げ速度のスケール(デフォルト1.0)',
            minimum: 0.5,
            maximum: 2.0,
          },
        },
        required: ['text', 'speaker'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'speak') {
    try {
      const { text, speaker, speedScale } = request.params.arguments;
      await speak(text, speaker, speedScale);
      return {
        content: [{ type: 'text', text: '音声の読み上げが完了しました' }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `エラー: ${error instanceof Error ? error.message : '不明なエラー'}` }],
        isError: true,
      };
    }
  }
  throw new Error(`Unknown tool: ${request.params.name}`);
});

async function main() {
  await launchMascotIfNeeded();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Claude Mascot MCP Server running');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
