import express from 'express';
import fetch from 'node-fetch';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware/auth.js';
import Problem from '../models/Problem.js';

const router = express.Router();

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please slow down and try again in a minute.' },
});

router.use(aiRateLimiter);

function getGroqApiKey() {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key || key === 'your_groq_api_key_here' || key === 'your_groq_api_key') {
    return null;
  }
  return key;
}

const CANDIDATE_MODELS = [
  process.env.GROQ_MODEL,
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
].filter(Boolean);

async function callGroqChat({ messages, max_tokens = 900, temperature = 0.4 }) {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    const err = new Error('Groq API key is not configured on the server. Please set GROQ_API_KEY in backend/.env');
    err.statusCode = 503;
    throw err;
  }

  const candidateModels = Array.from(new Set(CANDIDATE_MODELS));
  let lastError = null;

  for (const model of candidateModels) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens,
          temperature,
        }),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const errorMsg = data?.error?.message || `HTTP ${response.status}`;
        if (data?.error?.code === 'model_not_found' || /does not exist|model_not_found/i.test(errorMsg)) {
          console.warn(`Groq model '${model}' not available (${errorMsg}), trying fallback...`);
          lastError = new Error(errorMsg);
          continue;
        }
        const err = new Error(errorMsg);
        err.statusCode = response.status >= 400 && response.status < 600 ? response.status : 502;
        throw err;
      }

      const reply = data?.choices?.[0]?.message?.content;
      if (!reply) {
        throw new Error('Groq returned an empty response');
      }

      return { reply, model, usage: data?.usage };
    } catch (err) {
      if (err.name === 'AbortError') {
        const timeoutErr = new Error('Groq AI request timed out (30s)');
        timeoutErr.statusCode = 504;
        throw timeoutErr;
      }
      if (err.statusCode) throw err;
      lastError = err;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError || new Error('All Groq candidate models failed to respond');
}

async function resolveProblemContext(problemId, fallbackContext) {
  if (problemId) {
    try {
      const prob = await Problem.findById(problemId).lean();
      if (prob) {
        const cleanDesc = (prob.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const examplesText = (prob.examples || []).map((ex, i) =>
          `Example ${i + 1}: Input: ${ex.input} -> Expected Output: ${ex.output}${ex.explanation ? ` (Explanation: ${ex.explanation})` : ''}`
        ).join('\n');
        const constraintsText = (prob.constraints || []).join('; ');
        const hintsText = (prob.hints || []).map((h, i) => `Curated Hint ${i + 1}: ${h}`).join('\n');

        return {
          title: prob.title,
          difficulty: prob.difficulty,
          tags: prob.tags || [],
          cleanDesc,
          examplesText,
          constraintsText,
          hintsText,
          fullContextPrompt: `Problem: "${prob.title}" (${prob.difficulty})\nTags: ${(prob.tags || []).join(', ')}\nDescription: ${cleanDesc}\nConstraints: ${constraintsText || 'None specified'}\nExamples:\n${examplesText}${hintsText ? `\nCurated Hints:\n${hintsText}` : ''}`,
        };
      }
    } catch (e) {
      console.warn('Failed to fetch problem for AI context:', e.message);
    }
  }

  const cleanFallback = (fallbackContext || 'General Coding').replace(/<[^>]+>/g, ' ').trim();
  const title = cleanFallback.split(' — ')[0]?.split(' - ')[0]?.trim() || cleanFallback;
  return {
    title,
    difficulty: 'Medium',
    tags: [],
    cleanDesc: cleanFallback,
    examplesText: '',
    constraintsText: '',
    hintsText: '',
    fullContextPrompt: cleanFallback,
  };
}

/**
 * 1. AI TUTOR & PROGRESSIVE HINTS
 * POST /api/ai/hint
 */
router.post('/hint', authMiddleware, async (req, res) => {
  try {
    const { message, problemContext, problemId, history = [] } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (message.length > 4000) {
      return res.status(400).json({ error: 'Message exceeds 4000 characters limit' });
    }

    if (!Array.isArray(history)) {
      return res.status(400).json({ error: 'History must be an array' });
    }

    const sanitizedHistory = history.slice(-8).map(m => ({
      role: m.role === 'assistant' || m.role === 'ai' ? 'assistant' : 'user',
      content: String(m.content || m.text || '').slice(0, 3000),
    })).filter(m => m.content.trim().length > 0);

    const prob = await resolveProblemContext(problemId, problemContext);

    const priorHintCount = sanitizedHistory.filter(m =>
      m.role === 'user' && /\bhint\b/i.test(m.content)
    ).length;
    const isHintRequest = /\bhint\b/i.test(message);
    const nextHintLevel = isHintRequest ? priorHintCount + 1 : 1;

    const systemPrompt = `You are CompileX AI Tutor - an elite, encouraging coding interview coach embedded in CompileX.

CURRENT PROBLEM CONTEXT:
${prob.fullContextPrompt}

YOUR CORE RULES:
1. ONLY assist with this problem and relevant Data Structures & Algorithms. If the user asks about unrelated topics (e.g. weather, jokes, political topics, personal chatter), politely decline in a single sentence and redirect them to ${prob.title}.
2. SPOILER PROTECTION: NEVER provide the full working solution or entire code unless the user explicitly asks with clear intent such as "give me the full code", "show me the complete solution", or "I give up, show the answer".
3. PROGRESSIVE HINTS: When the user asks for a hint (Current Hint Level: ${nextHintLevel}):
   - Level 1: Focus on intuition, patterns to notice in the examples, and how constraints eliminate brute force.
   - Level 2: Suggest the optimal algorithmic paradigm or data structure (e.g., hash map, two pointers, sliding window, binary search, BFS) and explain why it fits.
   - Level 3: Outline the step-by-step logic and critical edge cases to handle, without writing the complete solution.
4. If curated problem hints exist, leverage them progressively:
${prob.hintsText || 'None'}
5. FORMATTING: Use clean GitHub-flavored markdown. Use **bold** for key concepts, \`inline code\` for variables/functions, and code blocks with language tags for any snippets.
6. Tone: Patient, encouraging, concise, and focused on helping the student discover the solution.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...sanitizedHistory,
      { role: 'user', content: message.trim() },
    ];

    const result = await callGroqChat({ messages, max_tokens: 800, temperature: 0.4 });
    return res.json({ reply: result.reply, model: result.model });

  } catch (err) {
    console.error('AI Tutor error:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'AI Tutor failed to respond' });
  }
});

/**
 * 2. AI CODE REVIEW
 * POST /api/ai/analyze
 */
router.post('/analyze', authMiddleware, async (req, res) => {
  try {
    const { code, language = 'python', problemContext, problemId } = req.body;

    if (!code || typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ error: 'No code provided for review' });
    }

    if (code.length > 25000) {
      return res.status(400).json({ error: 'Code exceeds maximum allowed size' });
    }

    if (process.env.ENFORCE_PRO_AI === 'true' && req.user?.plan !== 'pro') {
      return res.status(403).json({ error: 'AI Code Review is a Pro feature. Upgrade to Pro to unlock.' });
    }

    const prob = await resolveProblemContext(problemId, problemContext);

    const systemPrompt = `You are CompileX AI Tutor performing an expert code review for the problem: "${prob.title}".

PROBLEM CONTEXT:
${prob.fullContextPrompt}

Analyze the student's submitted ${language} code.
Respond strictly in this structured markdown format:

### 1. Correctness & Edge Cases
- State what the solution does correctly.
- Point out any logical bugs, index collisions, off-by-one errors, or unhandled edge cases (e.g. empty input, duplicates, extremes). Trace a specific input where it fails if applicable.

### 2. Complexity Analysis
- **Time Complexity:** O(...) - explain the mathematical reasoning (loops, recursion).
- **Space Complexity:** O(...) - explain auxiliary memory and recursion stack.

### 3. Key Improvement & Optimization
- Identify any inefficient loops or suboptimal data structures.
- Suggest the single most impactful optimization or stylistic improvement without rewriting their entire code.

Keep the review concise, actionable, and encouraging. Under 250 words.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Here is my ${language} solution for "${prob.title}":\n\`\`\`${language}\n${code}\n\`\`\`` },
    ];

    const result = await callGroqChat({ messages, max_tokens: 900, temperature: 0.3 });
    return res.json({ reply: result.reply, model: result.model });

  } catch (err) {
    console.error('AI Code Review error:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Code review failed' });
  }
});

/**
 * 3. AI COMPLEXITY ANALYSIS
 * POST /api/ai/complexity
 */
router.post('/complexity', authMiddleware, async (req, res) => {
  try {
    const { code, language = 'python', problemContext, problemId } = req.body;

    if (!code || typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ error: 'No code provided for complexity analysis' });
    }

    const prob = await resolveProblemContext(problemId, problemContext);

    const systemPrompt = `You are CompileX AI Complexity Analyzer.
Problem: "${prob.title}"
Constraints: ${prob.constraintsText || 'Standard constraints'}

Analyze the computational complexity of the student's ${language} code:

1. **Time Complexity**: State the Big-O time complexity. Provide a concise line-by-line justification for loops, nested iterations, recursive calls, and library functions.
2. **Space Complexity**: State the Big-O auxiliary space complexity. Detail extra arrays, hash maps, or call stack depth.
3. **Bottlenecks**: Highlight any inefficient loops, unnecessary duplicate operations, or heavy allocations.
4. **Optimization Potential**: Compare against the optimal time/space complexity for this problem and suggest concrete optimization strategies.

Format in clean markdown. Keep it crisp, educational, and precise.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Analyze the time and space complexity of this ${language} code for "${prob.title}":\n\`\`\`${language}\n${code}\n\`\`\`` },
    ];

    const result = await callGroqChat({ messages, max_tokens: 800, temperature: 0.2 });
    return res.json({ reply: result.reply, model: result.model });

  } catch (err) {
    console.error('AI Complexity error:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Complexity analysis failed' });
  }
});

/**
 * 4. AI DEBUGGING (INTEGRATED WITH REAL JUDGE0 RESULTS)
 * POST /api/ai/debug
 */
router.post('/debug', authMiddleware, async (req, res) => {
  try {
    const {
      code,
      language = 'python',
      problemContext,
      problemId,
      stderr = '',
      compileOutput = '',
      statusLabel = 'Runtime Error',
      testCase = null,
    } = req.body;

    if (!code || typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ error: 'Source code is required for debugging' });
    }

    const prob = await resolveProblemContext(problemId, problemContext);

    const realErrorOutput = (stderr || compileOutput || '').trim();
    const hasFailedTestCase = testCase && (testCase.input || testCase.expected || testCase.actual);

    const systemPrompt = `You are CompileX AI Debugger. A student's code failed execution in Judge0 for problem "${prob.title}".

PROBLEM CONTEXT:
${prob.fullContextPrompt}

REAL JUDGE0 EXECUTION DETAILS:
- Execution Verdict: ${statusLabel}
- Compiler / Standard Error Output:
${realErrorOutput ? `\`\`\`\n${realErrorOutput}\n\`\`\`` : 'No standard error stream captured'}
${hasFailedTestCase ? `- Failed Test Case Input: ${testCase.input}\n- Expected Output: ${testCase.expected}\n- Actual Student Output: ${testCase.actual}` : ''}

YOUR DEBUGGING DIRECTIVES:
1. Base your diagnosis STRICTLY on the real Judge0 output and actual code provided above. NEVER invent execution outputs or make up test cases.
2. If Compilation Error: Pinpoint the exact line number, syntax mistake, missing import, or type mismatch, and show the minimal syntax fix.
3. If Runtime Error (e.g. IndexError, NullPointerException, ZeroDivisionError, Segfault): Explain the exact trigger condition and how to guard against it.
4. If Wrong Answer / Failed Test Case: Trace the logic with the failing test case input, show where the student's computation diverged from the expected output, and explain the missing edge case or logical flaw.
5. If Time Limit Exceeded: Explain why the time complexity of their approach fails to process the input within the time limit given the constraints.
6. Provide clear, encouraging guidance to help them fix the error themselves without immediately giving away the full finished solution.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Please debug my ${language} code that failed with ${statusLabel}:\n\`\`\`${language}\n${code}\n\`\`\`` },
    ];

    const result = await callGroqChat({ messages, max_tokens: 900, temperature: 0.2 });
    return res.json({ reply: result.reply, model: result.model });

  } catch (err) {
    console.error('AI Debug error:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'AI debugging failed' });
  }
});

export default router;
