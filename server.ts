import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '25mb' }));

// Key-aware Gemini SDK clients (server-only) so updated secrets are picked up cleanly
let cachedKey = '';
let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedMediaBetaAi: GoogleGenAI | null = null;

function ensureClients() {
  const currentKey = process.env.GEMINI_API_KEY || '';
  if (!cachedAi || !cachedAudioAi || !cachedMediaBetaAi || currentKey !== cachedKey) {
    cachedKey = currentKey;
    cachedAi = new GoogleGenAI({
      apiKey: currentKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    cachedAudioAi = new GoogleGenAI({
      apiKey: currentKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    cachedMediaBetaAi = new GoogleGenAI({
      apiKey: currentKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 300_000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return { ai: cachedAi, audioAi: cachedAudioAi, mediaBetaAi: cachedMediaBetaAi };
}

function extractGeminiError(err: unknown, modelName?: string): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'API key permission denied. Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: `API quota reached for ${modelName || 'this model'}. Please wait a moment and try again.`,
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 404,
      message: 'Requested AI model endpoint was not found. Please check model availability.',
    };
  }
  return { status: 500, message: msg || 'Upstream AI service error.' };
}

function requireKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return false;
  }
  return true;
}

app.get('/api/health', (_req: Request, res: Response) => {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  res.json({
    ok: true,
    integrations: {
      geminiConfigured: hasGemini,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      removeBgConfigured: Boolean(process.env.REMOVE_BG_API_KEY),
    },
  });
});

// 1. AI Script Generator
app.post('/api/ai/script', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 600) : '';
    const format = typeof req.body?.format === 'string' ? req.body.format.trim().slice(0, 80) : 'YouTube Video';
    const tone = typeof req.body?.tone === 'string' ? req.body.tone.trim().slice(0, 60) : 'Engaging and clear';
    const durationSec = Math.min(900, Math.max(15, Number(req.body?.durationSec) || 60));

    if (!topic) {
      res.status(400).json({ error: 'Please provide a topic for your video script.' });
      return;
    }

    const { ai } = ensureClients();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a senior video producer and scriptwriter. Write concise, shootable scripts with strong hooks, clear visual b-roll cues, and timed voiceover narration.',
      input: `Create a ${durationSec}-second ${format} script about: "${topic}". Tone: ${tone}. Return structured JSON.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            hook: { type: 'string' },
            estimatedDurationSec: { type: 'number' },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  timecode: { type: 'string' },
                  visual: { type: 'string' },
                  narration: { type: 'string' },
                  onScreenText: { type: 'string' },
                },
                required: ['timecode', 'visual', 'narration', 'onScreenText'],
              },
            },
            callToAction: { type: 'string' },
          },
          required: ['title', 'hook', 'estimatedDurationSec', 'scenes', 'callToAction'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    res.json(JSON.parse(raw));
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

// 2. AI Smart Video Editor (natural-language command parser -> executable timeline actions)
app.post('/api/ai/smart-edit', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const command = typeof req.body?.command === 'string' ? req.body.command.trim().slice(0, 500) : '';
    const context = typeof req.body?.context === 'object' && req.body.context ? req.body.context : {};

    if (!command) {
      res.status(400).json({ error: 'Please enter an editing command.' });
      return;
    }

    const { ai } = ensureClients();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You convert natural-language video editing instructions into executable timeline operations. Only emit supported action types: trim_start, make_vertical, make_landscape, make_square, add_title, add_music, generate_captions, enhance_audio, remove_silence, apply_filter, create_short_version, adjust_speed, set_fade.',
      input: `Current timeline summary: ${JSON.stringify(context)}\nUser command: "${command}"\nReturn the actions to apply and a brief explanation.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            actions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string' },
                  valueNumber: { type: 'number' },
                  valueText: { type: 'string' },
                },
                required: ['type'],
              },
            },
          },
          required: ['summary', 'actions'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{"summary":"","actions":[]}';
    res.json(JSON.parse(raw));
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

// 3. AI Video Summarizer
app.post('/api/ai/summarize', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim().slice(0, 12000) : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : 'Untitled Video';
    const durationSec = Math.max(5, Number(req.body?.durationSec) || 60);

    if (!transcript) {
      res.status(400).json({ error: 'Please provide a transcript, script, or scene notes to summarize.' });
      return;
    }

    const { ai } = ensureClients();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You analyze video transcripts and produce concise executive summaries, accurate chapter timestamps, and high-retention short clip suggestions.',
      input: `Video title: "${title}" (${durationSec}s)\nContent:\n${transcript}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: { type: 'string' },
            keyTakeaways: { type: 'array', items: { type: 'string' } },
            chapters: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  timecode: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                },
                required: ['timecode', 'title', 'description'],
              },
            },
            shortClipIdeas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  startSec: { type: 'number' },
                  endSec: { type: 'number' },
                  reason: { type: 'string' },
                },
                required: ['label', 'startSec', 'endSec', 'reason'],
              },
            },
          },
          required: ['executiveSummary', 'keyTakeaways', 'chapters', 'shortClipIdeas'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    res.json(JSON.parse(raw));
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

// 4. AI Text-to-Speech (Gemini 3.8 Flash Lite TTS on v1beta -> WAV)
app.post('/api/ai/tts', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 2000) : '';
    const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
    const voice = allowedVoices.includes(req.body?.voice) ? req.body.voice : 'Kore';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 16) : 'en-US';
    const style = typeof req.body?.style === 'string' ? req.body.style.trim().slice(0, 120) : 'Natural, clear studio narrator';

    if (!text) {
      res.status(400).json({ error: 'Please enter the text you want to synthesize.' });
      return;
    }

    const { audioAi } = ensureClients();
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [{ type: 'speech_metadata', style }],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ language, voice }],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'No audio was returned by the speech synthesis service.' });
      return;
    }

    res.json({
      mimeType: audio.mime_type || 'audio/wav',
      base64: audio.data,
      voice,
      language,
    });
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-3.8-flash-lite-tts');
    res.status(info.status).json({ error: info.message });
  }
});

// 5. AI Speech-to-Text / Auto Captions (Gemini 3.5 Transcribe on v1beta)
app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const base64Audio = typeof req.body?.data === 'string' ? req.body.data.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const allowedMimes = ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/m4a'];
    const safeMime = allowedMimes.includes(mimeType) ? (mimeType === 'audio/m4a' ? 'audio/mp4' : mimeType) : 'audio/webm';

    if (!base64Audio || base64Audio.length > 22_000_000) {
      res.status(400).json({ error: 'Please provide a valid audio file under 15 MB.' });
      return;
    }

    const { audioAi } = ensureClients();
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: base64Audio,
          mime_type: safeMime,
        },
        {
          type: 'text',
          text: 'Transcribe this audio accurately. Identify speaker changes when noticeable.',
        },
      ],
      store: false,
    });

    const transcript = interaction.output_text?.trim() || '';
    res.json({ transcript });
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-3.5-transcribe');
    res.status(info.status).json({ error: info.message });
  }
});

// 6. AI Motion Video Generator (Free Tier: Gemini Helium storyboard + optional Gemini TTS voiceover, rendered locally to WebM)
app.post('/api/ai/video', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1000) : '';
    const aspectRatio = req.body?.aspectRatio === '9:16' ? '9:16' : '16:9';
    const allowedDurSec = [5, 8, 12, 15];
    const parsedDur = typeof req.body?.duration === 'string'
      ? parseInt(req.body.duration.replace(/s$/i, ''), 10)
      : Number(req.body?.durationSec || req.body?.duration);
    const totalDurationSec = allowedDurSec.includes(parsedDur) ? parsedDur : Math.min(20, Math.max(4, parsedDur || 8));
    const style = typeof req.body?.style === 'string' ? req.body.style.trim().slice(0, 60) : 'Auto';
    const includeVoiceover = Boolean(req.body?.includeVoiceover);

    if (!prompt) {
      res.status(400).json({ error: 'Please describe the video scene you want to generate.' });
      return;
    }

    const sceneCount = totalDurationSec <= 5 ? 2 : totalDurationSec <= 9 ? 3 : 4;
    const { ai, audioAi } = ensureClients();

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an award-winning motion graphics director. Design crisp, high-contrast, multi-scene animated video storyboards suitable for 2D canvas rendering. Pick rich dark/moody or vivid color hex palettes (#RRGGBB) with strong white text readability. Use punchy short headlines (3-6 words), concise subtitles (5-12 words), optional short kicker labels (1-2 words), and natural voiceover narration lines that fit the scene duration. Choose effect strictly from: particles, rain, bokeh, starfield, grid, waves, aurora, sunburst, minimal. Choose camera strictly from: zoom-in, zoom-out, pan-left, pan-right, drift. Choose textAnimation strictly from: fade, slide-up, zoom, typewriter.',
      input: `Create a ${sceneCount}-scene animated motion video storyboard.\nPrompt: "${prompt}"\nStyle preference: ${style}\nAspect ratio: ${aspectRatio}\nTotal duration: ${totalDurationSec} seconds.\nEnsure scene durationSec values add up to ${totalDurationSec}.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            style: { type: 'string' },
            voiceoverScript: { type: 'string' },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  durationSec: { type: 'number' },
                  kicker: { type: 'string' },
                  headline: { type: 'string' },
                  subtitle: { type: 'string' },
                  narration: { type: 'string' },
                  bgStart: { type: 'string', description: 'Dark or rich background start hex color like #09090b' },
                  bgMid: { type: 'string', description: 'Background middle gradient hex color like #1e1b4b' },
                  bgEnd: { type: 'string', description: 'Background end gradient hex color like #0f172a' },
                  accentColor: { type: 'string', description: 'Vibrant accent hex color like #ef4444 or #06b6d4' },
                  textColor: { type: 'string', description: 'High-contrast text hex color, usually #ffffff' },
                  effect: { type: 'string', description: 'One of: particles, rain, bokeh, starfield, grid, waves, aurora, sunburst, minimal' },
                  camera: { type: 'string', description: 'One of: zoom-in, zoom-out, pan-left, pan-right, drift' },
                  textAnimation: { type: 'string', description: 'One of: fade, slide-up, zoom, typewriter' },
                },
                required: [
                  'durationSec',
                  'headline',
                  'subtitle',
                  'bgStart',
                  'bgMid',
                  'bgEnd',
                  'accentColor',
                  'textColor',
                  'effect',
                  'camera',
                  'textAnimation',
                ],
              },
            },
          },
          required: ['title', 'style', 'scenes'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const plan = JSON.parse(rawText);

    let voiceoverBase64: string | undefined;
    let voiceoverMimeType: string | undefined;

    if (includeVoiceover) {
      const narrationText =
        typeof plan.voiceoverScript === 'string' && plan.voiceoverScript.trim()
          ? plan.voiceoverScript.trim()
          : (Array.isArray(plan.scenes)
              ? plan.scenes.map((s: any) => s?.narration || s?.headline || '').filter(Boolean).join('. ')
              : '');

      if (narrationText) {
        try {
          const tts = await audioAi.interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text: narrationText.slice(0, 600),
                annotations: [{ type: 'speech_metadata', style: 'Warm, cinematic video narrator' }],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [{ language: 'en-US', voice: 'Kore' }],
            },
            store: false,
          });
          if (tts.output_audio?.data) {
            voiceoverBase64 = tts.output_audio.data;
            voiceoverMimeType = tts.output_audio.mime_type || 'audio/wav';
          }
        } catch {
          // Return motion video plan even if optional TTS fails
        }
      }
    }

    res.json({
      plan: {
        ...plan,
        aspectRatio,
        totalDurationSec,
      },
      voiceoverBase64,
      voiceoverMimeType,
    });
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

// 7. Subtitle Formatter / Caption Generation from text
app.post('/api/ai/captions-from-text', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 8000) : '';
    const durationSec = Math.max(5, Math.min(3600, Number(req.body?.durationSec) || 30));

    if (!text) {
      res.status(400).json({ error: 'Please provide dialogue or narration text to generate synchronized captions.' });
      return;
    }

    const { ai } = ensureClients();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Split the narration into clean, readable video subtitles (max 42 characters per line) with non-overlapping startSec and endSec timestamps spanning the requested duration.',
      input: `Duration: ${durationSec} seconds.\nNarration:\n${text}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            cues: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  startSec: { type: 'number' },
                  endSec: { type: 'number' },
                  text: { type: 'string' },
                },
                required: ['startSec', 'endSec', 'text'],
              },
            },
          },
          required: ['cues'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{"cues":[]}';
    res.json(JSON.parse(raw));
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

// 8. AI Titles, Tags & Hooks Pack (Free Tier: Gemini Helium)
app.post('/api/ai/seo-pack', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 600) : '';
    const platform = typeof req.body?.platform === 'string' ? req.body.platform.trim().slice(0, 60) : 'YouTube';
    const audience = typeof req.body?.audience === 'string' ? req.body.audience.trim().slice(0, 120) : 'General creators';

    if (!topic) {
      res.status(400).json({ error: 'Please describe your video topic first.' });
      return;
    }

    const { ai } = ensureClients();
    const generateOnce = async () => {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a video growth strategist. Always return complete, ready-to-publish copy with zero placeholders, zero ellipses ("..."), and zero empty arrays. Output exactly 5 titles, 3 spoken opening hooks, a rich 2-4 sentence SEO description, 8 relevant hashtags starting with #, and 4 bold 2-4 word thumbnail text ideas.',
        input: `Platform: ${platform}\nTarget audience: ${audience}\nVideo topic: "${topic}"\nReturn all 5 fields fully populated with specific, high-retention copy.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              titles: {
                type: 'array',
                description: 'Exactly 5 distinct, click-worthy video titles under 70 characters each.',
                items: { type: 'string' },
              },
              hooks: {
                type: 'array',
                description: 'Exactly 3 complete 1-2 sentence spoken opening hooks for the first 3 seconds.',
                items: { type: 'string' },
              },
              description: {
                type: 'string',
                description: 'A complete 2-4 sentence SEO-friendly video description with keywords and a clear call to action.',
              },
              hashtags: {
                type: 'array',
                description: '8 relevant hashtags, each starting with #.',
                items: { type: 'string' },
              },
              thumbnailIdeas: {
                type: 'array',
                description: '4 short punchy 2-4 word uppercase thumbnail text overlays.',
                items: { type: 'string' },
              },
            },
            required: ['titles', 'hooks', 'description', 'hashtags', 'thumbnailIdeas'],
          },
        },
      });
      const raw = interaction.output_text?.trim() || '{}';
      return JSON.parse(raw);
    };

    const isComplete = (data: any) =>
      Array.isArray(data?.titles) &&
      data.titles.length >= 3 &&
      Array.isArray(data?.hooks) &&
      data.hooks.length >= 2 &&
      data.hooks.every((h: unknown) => typeof h === 'string' && h.trim().length > 15 && !h.trim().endsWith('...')) &&
      typeof data?.description === 'string' &&
      data.description.trim().length >= 50 &&
      Array.isArray(data?.hashtags) &&
      data.hashtags.length >= 4 &&
      Array.isArray(data?.thumbnailIdeas) &&
      data.thumbnailIdeas.length >= 3;

    let result = await generateOnce();
    if (!isComplete(result)) {
      result = await generateOnce();
    }

    const cleanArray = (arr: unknown, minLen = 1) =>
      Array.isArray(arr)
        ? arr.map((v) => String(v ?? '').trim()).filter((s) => s.length >= minLen && s !== '...')
        : [];

    res.json({
      titles: cleanArray(result.titles, 4).slice(0, 6),
      hooks: cleanArray(result.hooks, 6).slice(0, 4),
      description: typeof result.description === 'string' && result.description.trim() !== '...' ? result.description.trim() : '',
      hashtags: cleanArray(result.hashtags, 2)
        .map((t) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`))
        .slice(0, 12),
      thumbnailIdeas: cleanArray(result.thumbnailIdeas, 2).slice(0, 6),
    });
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

// 9. AI Subtitle Translator (Free Tier: Gemini Helium)
app.post('/api/ai/translate-subtitles', async (req: Request, res: Response) => {
  if (!requireKey(res)) return;
  try {
    const targetLanguage = typeof req.body?.targetLanguage === 'string' ? req.body.targetLanguage.trim().slice(0, 50) : 'Spanish';
    const rawCues = Array.isArray(req.body?.cues) ? req.body.cues.slice(0, 80) : [];

    if (rawCues.length === 0) {
      res.status(400).json({ error: 'Please add at least one subtitle line to translate.' });
      return;
    }

    const sanitized = rawCues.map((c: any, idx: number) => ({
      id: typeof c?.id === 'string' ? c.id : `cue-${idx + 1}`,
      startSec: Number(c?.startSec) || 0,
      endSec: Number(c?.endSec) || 3,
      text: String(c?.text || '').slice(0, 240),
    }));

    const { ai } = ensureClients();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a professional subtitle translator. Translate every single cue naturally into the target language while keeping text concise for on-screen captions. Preserve every id, startSec, and endSec exactly as provided. Never omit cues.',
      input: `Target language: ${targetLanguage}\nSubtitle cues JSON:\n${JSON.stringify(sanitized)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            cues: {
              type: 'array',
              description: 'Translated subtitle cues in the exact same order and length as the input.',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'Exact id from the input cue.' },
                  startSec: { type: 'number', description: 'Exact startSec from the input cue.' },
                  endSec: { type: 'number', description: 'Exact endSec from the input cue.' },
                  text: { type: 'string', description: 'Natural translated caption text in the target language.' },
                },
                required: ['id', 'startSec', 'endSec', 'text'],
              },
            },
          },
          required: ['cues'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{"cues":[]}';
    const parsed = JSON.parse(raw);
    const outCues = Array.isArray(parsed?.cues)
      ? parsed.cues.map((c: any, idx: number) => ({
          id: sanitized[idx]?.id || String(c?.id || `cue-${idx + 1}`),
          startSec: sanitized[idx]?.startSec ?? (Number(c?.startSec) || 0),
          endSec: sanitized[idx]?.endSec ?? (Number(c?.endSec) || 3),
          text: String(c?.text || sanitized[idx]?.text || '').trim(),
        }))
      : sanitized;
    res.json({ cues: outCues });
  } catch (err) {
    const info = extractGeminiError(err, 'gemini-helium');
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`AIM VIDEO STUDIO server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
