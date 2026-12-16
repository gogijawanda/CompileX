import express from 'express';
import fetch from 'node-fetch';
import Submission from '../models/Submission.js';
import Problem from '../models/Problem.js';
import User from '../models/User.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

const LANG_MAP = {
  cpp:        { language: 'c++',        version: '10.2.0'  },
  python:     { language: 'python',     version: '3.10.0'  },
  java:       { language: 'java',       version: '15.0.2'  },
  c:          { language: 'c',          version: '10.2.0'  },
  javascript: { language: 'javascript', version: '18.15.0' },
};

const JUDGE0_LANG = { cpp: 54, python: 71, java: 62, c: 50, javascript: 63 };
const JUDGE0_URL = (process.env.JUDGE0_URL || 'http://localhost:2358').replace(/\/+$/, '');
const JUDGE0_BATCH_URL = `${JUDGE0_URL}/submissions/batch`;

// const judge0Headers = { 'Content-Type': 'application/json' };
const judge0Headers = {
    'Content-Type': 'application/json',
    ...(process.env.JUDGE0_TOKEN && {
        'X-Judge0-Token': process.env.JUDGE0_TOKEN
    })
};
const fixInput = s => s.replace(/\\n/g, '\n');




const applyWrapper = (userCode, wrapper) => {
  if (!wrapper || !wrapper.trim()) return userCode;
  return wrapper.replace('__USER_CODE__', userCode);
};

async function runBatch(code, lang, inputs) {
  try {
    const langKey = lang.language === 'c++' ? 'cpp' : lang.language;
    const langId = JUDGE0_LANG[langKey];
    if (!langId) throw new Error(`No Judge0 language ID configured for ${langKey}`);

    const createResp = await fetch(`${JUDGE0_BATCH_URL}?base64_encoded=false`, {
      method: 'POST',
      headers: judge0Headers,
      body: JSON.stringify({
        submissions: inputs.map(stdin => ({
          source_code: code,
          language_id: langId,
          stdin,
          cpu_time_limit: 5,
          wall_time_limit: 10,
        })),
      }),
    });

    const createData = await createResp.json();
    if (!createResp.ok || !Array.isArray(createData)) {
      const message = createData?.error || createData?.message || `HTTP ${createResp.status}`;
      throw new Error(`Judge0 could not create submissions (${message})`);
    }

    const tokens = createData.map(item => item.token).filter(Boolean);
    if (tokens.length !== inputs.length) throw new Error('Judge0 returned an incomplete submission token list');
    const tokenList = tokens.map(encodeURIComponent).join(',');

    let results = null;
    // Judge0 submissions are asynchronous. Poll until every test case reaches
    // a terminal status (3 or higher), allowing slower local workers time to run.
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 1000));
      const getResp = await fetch(
        `${JUDGE0_BATCH_URL}?tokens=${tokenList}&base64_encoded=false`,
        { headers: judge0Headers }
      );
      const data = await getResp.json();
      if (!getResp.ok || !Array.isArray(data.submissions)) {
        const message = data?.error || data?.message || `HTTP ${getResp.status}`;
        throw new Error(`Judge0 could not read submission results (${message})`);
      }
      const allDone = data.submissions.length === inputs.length && data.submissions.every(s => s.status?.id >= 3);
      if (allDone) { results = data.submissions; break; }
    }

    if (!results) return inputs.map(() => ({
      stdout: '', stderr: 'Judge0 did not finish execution within 60 seconds', compileOutput: '',
      exitCode: 1, status: { id: 13, description: 'Judging Timed Out' },
      statusLabel: 'Judging Timed Out', runtime: 'N/A', runtimeMs: 0, memory: 'N/A',
    }));

    return results.map(s => {
      const id = s.status?.id;
      const statusLabel =
        id === 3  ? 'Accepted' :
        id === 4  ? 'Wrong Answer' :
        id === 5  ? 'Time Limit Exceeded' :
        id === 6  ? 'Compilation Error' :
        id >= 7 && id <= 12 ? 'Runtime Error' :
        id === 13 ? 'Internal Error' :
        id === 14 ? 'Runtime Error' :
        'Runtime Error';
      const runtimeMs = Number.isFinite(Number(s.time)) ? Math.round(Number(s.time) * 1000) : 0;
      return {
        stdout:      (s.stdout || '').trim(),
        stderr:      (s.stderr || s.compile_output || s.message || '').trim(),
        compileOutput: (s.compile_output || '').trim(),
        exitCode:    id === 3 ? 0 : 1,
        status:      s.status || null,
        statusLabel,
        runtime:     s.time == null ? 'N/A' : `${runtimeMs}ms`,
        runtimeMs,
        memory:      s.memory == null ? 'N/A' : `${s.memory}KB`,
      };
    });
  } catch (err) {
    console.error('Judge0 request failed:', err.message);
    return inputs.map(() => ({
      stdout: '', stderr: err.message || 'Execution service unavailable', compileOutput: '',
      exitCode: 1, status: { id: 13, description: 'Internal Error' },
      statusLabel: 'Internal Error', runtime: 'N/A', runtimeMs: 0, memory: 'N/A',
    }));
  }
}


router.post('/run', authMiddleware, async (req, res) => {
  try {
    const { code, language, problemId } = req.body;
    const lang = LANG_MAP[language];
    if (!lang) return res.status(400).json({ error: 'Unsupported language' });

    if (!problemId) {
      const { stdin = '' } = req.body;
      const [result] = await runBatch(code, lang, [fixInput(stdin)]);
      return res.json({ results: [{
        input: stdin, expected: '', actual: result.stdout, stdout: result.stdout,
        passed: result.exitCode === 0, stderr: result.stderr,
        compileOutput: result.compileOutput, status: result.status,
        statusLabel: result.statusLabel, runtime: result.runtime, runtimeMs: result.runtimeMs,
        memory: result.memory,
      }] });
    }

    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).json({ error: 'Problem not found' });


    const wrapper = problem.codeWrapper?.[language] || '';
    const finalCode = applyWrapper(code, wrapper);


    const testCases = problem.testCases.filter(tc => !tc.hidden);
    if (testCases.length === 0) return res.json({ results: [] });

    const inputs = testCases.map(tc => fixInput(tc.input));
    const batchResults = await runBatch(finalCode, lang, inputs);

    const results = testCases.map((tc, i) => {
      const r = batchResults[i];
      const actual = r.stdout;
      const expected = tc.expected.trim();
      return {
        input:       tc.input,
        expected,
        actual:      r.exitCode !== 0 ? (r.stderr || 'Runtime Error') : actual,
        passed:      r.exitCode === 0 && actual === expected,
        stderr:      r.stderr,
        stdout:      r.stdout,
        compileOutput: r.compileOutput,
        status:      r.status,
        statusLabel: r.statusLabel,
        runtime:     r.runtime,
        runtimeMs:   r.runtimeMs,
        memory:      r.memory,
      };
    });

    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


router.post('/', authMiddleware, async (req, res) => {
  try {
    const { code, language, problemId } = req.body;
    const lang = LANG_MAP[language];
    if (!lang) return res.status(400).json({ error: 'Unsupported language' });

    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).json({ error: 'Problem not found' });


    const wrapper = problem.codeWrapper?.[language] || '';
    const finalCode = applyWrapper(code, wrapper);


    const testCases = problem.testCases;
    if (testCases.length === 0) {
      const [result] = await runBatch(finalCode, lang, ['']);
      const verdict = result.status?.id === 6 ? 'Compilation Error' :
        result.status?.id === 5 ? 'Time Limit Exceeded' :
        result.status?.id === 13 ? 'Error' :
        result.exitCode === 0 ? 'Accepted' : 'Runtime Error';
      const sub = new Submission({
        user: req.user.id, problem: problemId, language, code,
        verdict, runtime: result.runtime,
        testsPassed: result.exitCode === 0 ? 1 : 0, testsTotal: 1,
        output: result.stdout, stderr: result.stderr,
      });
      await sub.save();
      await updateUserStats(req.user.id, problem, verdict === 'Accepted');
      return res.json({ ...sub.toObject(), stdout: result.stdout, compileOutput: result.compileOutput,
        status: result.status, statusLabel: result.statusLabel, memory: result.memory,
        beats: null, failCase: null });
    }

    const inputs = testCases.map(tc => fixInput(tc.input));
    const batchResults = await runBatch(finalCode, lang, inputs);

    let passed = 0, firstFail = null, totalRuntime = 0;
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const r = batchResults[i];
      totalRuntime += r.runtimeMs || 0;
      const actual = r.stdout;
      const expected = tc.expected.trim();

      if (r.exitCode !== 0) {
        const errorVerdict = r.status?.id === 6 ? 'Compilation Error' :
          r.status?.id === 5 ? 'Time Limit Exceeded' :
          r.status?.id === 13 ? 'Error' : 'Runtime Error';
        if (!firstFail) firstFail = {
          input:    tc.input,
          expected,
          actual:   r.stderr || 'Runtime Error',
          stdout:   r.stdout,
          stderr:   r.stderr,
          compileOutput: r.compileOutput,
          status:   r.status,
          statusLabel: r.statusLabel,
          runtime:  r.runtime,
          memory:   r.memory,
          verdict:  errorVerdict,
          isHidden: tc.hidden,
        };
        break;
      }
      if (actual === expected) {
        passed++;
      } else if (!firstFail) {
        firstFail = {
          input:    tc.hidden ? '(hidden)' : tc.input,
          expected: tc.hidden ? '(hidden)' : expected,
          actual:   tc.hidden ? '(hidden)' : actual,
          stdout:   tc.hidden ? '' : actual,
          status:   r.status,
          statusLabel: r.statusLabel,
          runtime:  r.runtime,
          memory:   r.memory,
          isHidden: tc.hidden,
        };
      }
    }

    const verdict =
      passed === testCases.length ? 'Accepted' :
      firstFail?.verdict || (firstFail?.stderr ? 'Runtime Error' : 'Wrong Answer');

    const sub = new Submission({
      user:        req.user.id,
      problem:     problemId,
      language,
      code,
      verdict,
      runtime:     `${Math.round(totalRuntime / testCases.length)}ms`,
      testsPassed: passed,
      testsTotal:  testCases.length,
      output:      firstFail ? JSON.stringify(firstFail) : '',
      stderr:      firstFail?.stderr || '',
    });
    await sub.save();
    await updateUserStats(req.user.id, problem, verdict === 'Accepted');

    const firstVisibleResult = batchResults[testCases.findIndex(tc => !tc.hidden)] || batchResults[0];
    res.json({
      ...sub.toObject(),
      stdout: firstFail?.isHidden ? '' : (firstFail?.stdout ?? firstVisibleResult?.stdout ?? ''),
      compileOutput: firstFail?.isHidden ? '' : (firstFail?.compileOutput || ''),
      status: firstFail?.status || firstVisibleResult?.status || { id: 3, description: 'Accepted' },
      statusLabel: firstFail?.statusLabel || firstVisibleResult?.statusLabel || 'Accepted',
      memory: firstFail?.memory || firstVisibleResult?.memory || 'N/A',
      beats:    verdict === 'Accepted' ? Math.floor(Math.random() * 30 + 65) : null,
      failCase: firstFail,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


router.get('/me', authMiddleware, async (req, res) => {
  try {
    const { problemId, limit = 20 } = req.query;
    const query = { user: req.user.id };
    if (problemId) query.problem = problemId;
    const subs = await Submission.find(query)
      .populate('problem', 'title number slug difficulty')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));
    res.json(subs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


async function updateUserStats(userId, problem, accepted) {
  try {
    const user = await User.findById(userId);
    if (!user) return;
    const pid = problem._id.toString();
    const alreadySolved = user.solved.map(s => s.toString()).includes(pid);
    if (!user.attempted.map(a => a.toString()).includes(pid)) user.attempted.push(problem._id);
    if (accepted && !alreadySolved) {
      user.solved.push(problem._id);
      user.rating += (problem.points || 0);
      user.ratingTitle = getRatingTitle(user.rating);
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      if (user.streakLast === today) {}
      else if (user.streakLast === yesterday) { user.streak += 1; }
      else { user.streak = 1; }
      user.streakLast = today;
    }
    await user.save();
  } catch (err) { console.error('updateUserStats error:', err); }
}

function getRatingTitle(r) {
 if (r < 400)  return 'Beginner';
    if (r < 800)  return 'Coder';
    if (r < 1200) return 'Problem Solver';
    if (r < 1600) return 'Algorithmist';
    if (r < 2000) return 'Code Expert';
    if (r < 2400) return 'Senior Algorithmist';
    if (r < 2800) return 'Elite Programmer';
    return 'Legendary Coder';
}

export default router;
