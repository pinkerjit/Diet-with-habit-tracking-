import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const IS_PROD = process.env.NODE_ENV === 'production';

function resolvePort(): number {
  const args = process.argv.slice(2);
  const portIdx = args.indexOf('--port');
  if (portIdx !== -1 && args[portIdx + 1]) {
    const parsed = Number(args[portIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const portEq = args.find((a) => a.startsWith('--port='));
  if (portEq) {
    const parsed = Number(portEq.split('=')[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  if (!IS_PROD && process.env.DEFAULT_APP_PORT) {
    const fallback = Number(process.env.DEFAULT_APP_PORT);
    if (Number.isFinite(fallback) && fallback > 0) return fallback;
  }
  return Number(process.env.PORT || 3000);
}

function resolveHost(): string {
  const args = process.argv.slice(2);
  const hostIdx = args.indexOf('--host');
  if (hostIdx !== -1 && args[hostIdx + 1]) {
    return args[hostIdx + 1];
  }
  const hostEq = args.find((a) => a.startsWith('--host='));
  if (hostEq) {
    return hostEq.split('=')[1] || '0.0.0.0';
  }
  return '0.0.0.0';
}

const PORT = resolvePort();
const HOST = resolveHost();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sendGeminiMissingKey(res: Response) {
  return res.status(503).json({
    error:
      'GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to enable AI meal scanning and coaching.',
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'AI request failed');
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API access was denied. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: raw.length > 220 ? `${raw.slice(0, 220)}…` : raw,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
  });

  // 1. Nutrition Scanner: analyze uploaded or preset meal image via Gemini
  app.post('/api/ai/nutrition-scan', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      sendGeminiMissingKey(res);
      return;
    }

    const { imageBase64, mimeType, dietaryPreference, allergies } = (req.body ?? {}) as {
      imageBase64?: string;
      mimeType?: string;
      dietaryPreference?: string;
      allergies?: string[];
    };

    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);
    if (!imageBase64 || typeof imageBase64 !== 'string' || !mimeType || !allowedMimes.has(mimeType)) {
      res.status(400).json({ error: 'Please provide a valid JPEG, PNG, or WebP meal image.' });
      return;
    }

    const allergyText =
      Array.isArray(allergies) && allergies.length > 0 ? allergies.join(', ') : 'None';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a precision sports nutritionist and visual food estimator. Inspect the dish image carefully, identify visible ingredients with realistic screen coordinates (xPct and yPct from 15 to 85 where the ingredient appears in the photo), estimate total kcal and macros accurately, and flag any user allergens.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: 'text',
            text: `Analyze this meal photo for a user with dietary preference "${dietaryPreference || 'balanced'}" and allergies: "${allergyText}". Return strict JSON matching the schema.`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              mealName: { type: 'string' },
              servingLabel: { type: 'string' },
              totalKcal: { type: 'number' },
              proteinG: { type: 'number' },
              carbsG: { type: 'number' },
              fatsG: { type: 'number' },
              fiberG: { type: 'number' },
              ingredients: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    portion: { type: 'string' },
                    calories: { type: 'number' },
                    xPct: { type: 'number' },
                    yPct: { type: 'number' },
                  },
                  required: ['name', 'portion', 'calories', 'xPct', 'yPct'],
                },
              },
              allergenWarnings: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: [
              'mealName',
              'servingLabel',
              'totalKcal',
              'proteinG',
              'carbsG',
              'fatsG',
              'fiberG',
              'ingredients',
              'allergenWarnings',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'No analysis returned from AI scanner.' });
        return;
      }
      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. AI Summary Insights: daily progress & nutrition coaching summary
  app.post('/api/ai/summary-insights', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      sendGeminiMissingKey(res);
      return;
    }

    const metrics = (req.body ?? {}) as Record<string, unknown>;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are HabitFuel AI Coach. Give concise, practical, encouraging feedback grounded strictly in the numbers provided. Avoid generic fluff.',
        input: `Summarize today's fitness, nutrition, hydration, and habit metrics and give 3 crisp next actions:\n${JSON.stringify(metrics)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              focusBadge: { type: 'string' },
              summary: { type: 'string' },
              recommendations: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['headline', 'focusBadge', 'summary', 'recommendations'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Empty insight response.' });
        return;
      }
      res.json(JSON.parse(rawJson));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Ask AI: nutrition, meal swap, recipe & habit coach
  app.post('/api/ai/ask', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      sendGeminiMissingKey(res);
      return;
    }

    const { question, context } = (req.body ?? {}) as {
      question?: string;
      context?: Record<string, unknown>;
    };

    if (!question || typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({ error: 'Enter a nutrition, meal, or habit question first.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are HabitFuel Ask AI, a helpful gym nutritionist and habit coach. Answer in clear short paragraphs or crisp bullet points (under 140 words), respecting user allergies and remaining macro targets.',
        input: `User Context: ${JSON.stringify(context ?? {})}\n\nUser Question: ${question.trim().slice(0, 600)}`,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Empty response from AI coach.' });
        return;
      }
      res.json({ answer });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!IS_PROD) {
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const viteReady = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: hmrEnabled,
        },
        appType: 'spa',
      }),
    );

    app.use((req, res, next) => {
      viteReady
        .then((vite) => {
          vite.middlewares(req, res, next);
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`HabitFuel server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
