import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { buildVoiceCatalog } from '../src/audio/voiceCatalog.ts';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'audio', 'voice');
const FORCE_REGENERATE = process.argv.includes('--force');

// Optional ElevenLabs override if user sets ELEVENLABS_API_KEY
const ELEVENLABS_KEY = process.env.ELEVENLABS_API_KEY?.trim();
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || 'cgSgspJ2msm6clMCkdW9'; // Jessica - Playful, Bright, Warm
const ELEVENLABS_MODEL_ID = process.env.ELEVENLABS_MODEL_ID?.trim() || 'eleven_v4';

async function synthElevenLabs(text: string): Promise<Buffer> {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}?output_format=mp3_44100_64`;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_KEY!,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: ELEVENLABS_MODEL_ID,
        language_code: 'id',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          speed: 0.95,
        },
      }),
    });
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
    const errText = await res.text();
    lastError = new Error(`ElevenLabs error ${res.status}: ${errText}`);
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, attempt * 1500));
      continue;
    }
    throw lastError;
  }

  throw lastError ?? new Error('ElevenLabs failed after retries');
}

async function synthEdgeNeural(tts: MsEdgeTTS, text: string): Promise<Buffer> {
  const { audioStream } = tts.toStream(text, {
    rate: '-4%',
    pitch: '+6Hz',
  });
  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });
  const clips = buildVoiceCatalog();
  const provider = ELEVENLABS_KEY
    ? `ElevenLabs (${ELEVENLABS_MODEL_ID}, voice ${ELEVENLABS_VOICE_ID})`
    : 'Azure Neural (id-ID-GadisNeural)';
  console.log(`Generating ${clips.length} Indonesian voiceover clips using ${provider}...`);

  let tts: MsEdgeTTS | null = null;
  if (!ELEVENLABS_KEY) {
    tts = new MsEdgeTTS();
    await tts.setMetadata('id-ID-GadisNeural', OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  }

  let totalBytes = 0;
  let generatedCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const outPath = path.join(OUT_DIR, `${clip.id}.mp3`);

    if (!FORCE_REGENERATE) {
      try {
        await access(outPath);
        skippedCount++;
        continue;
      } catch {
        // File does not exist yet; generate it below
      }
    }

    let buf: Buffer;
    if (ELEVENLABS_KEY) {
      buf = await synthElevenLabs(clip.text);
    } else {
      buf = await synthEdgeNeural(tts!, clip.text);
    }

    if (buf.length < 200) {
      throw new Error(`Generated clip ${clip.id} is unexpectedly tiny (${buf.length} bytes)`);
    }

    await writeFile(outPath, buf);
    totalBytes += buf.length;
    generatedCount++;
    console.log(`[${i + 1}/${clips.length}] ${clip.id}.mp3 (${(buf.length / 1024).toFixed(1)} KB) — "${clip.text}"`);
  }

  tts?.close();
  console.log(
    `Done! Generated ${generatedCount} new clips (${(totalBytes / 1024).toFixed(1)} KB), skipped ${skippedCount} existing clips in ${OUT_DIR}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
