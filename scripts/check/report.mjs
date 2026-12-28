// How a check is run and told: each one gives { bad: [what is wrong], say: 'what was seen' }.
import { fileURLToPath } from 'node:url';
export async function tell(name, run) {
  const t = Date.now(); let r; try { r = await run(); } catch (e) { r = { bad: [e.message], say: '' }; }
  console.log(`${r.bad.length ? 'HỎNG' : 'ĐẠT '} ${name} (${((Date.now() - t) / 1000).toFixed(1)} s) ${r.say}`); for (const b of r.bad) console.log('     - ' + b);
  return !r.bad.length;
}
// Started by hand rather than by run.mjs
export async function alone(url, run) { if (process.argv[1] === fileURLToPath(url)) process.exitCode = await tell(run.name, run) ? 0 : 1; }
