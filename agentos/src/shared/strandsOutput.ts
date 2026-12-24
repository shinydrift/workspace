import stripAnsi from 'strip-ansi';
import type { MessageContentBlock } from './types';

// `strands --print` has no JSON output, so its terminal transcript is parsed instead. Strands strips
// escape codes from model text and tool output before printing, so the styled markers below can only
// come from the CLI itself: a file that contains "agent >" is never mistaken for a new section.
//   ESC[2mthinking > …ESC[0m            reasoning
//   ESC[36magent >ESC[0m …ESC[0m        answer text
//   ESC[2m⚙ name(input)ESC[0m           tool call (input is cut to 80 characters)
//   ESC[2m↳ESC[0m …                     tool result
//   ESC[32m✓ESC[0m ESC[2mdoneESC[0m     tool result with no output
//   ESC[31m✗ESC[0m ESC[2merror: …ESC[0m failed tool call
//   ESC[2mN tokens  (…)ESC[0m           usage footer
/* eslint-disable no-control-regex */
const SPINNER = /\r[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] thinking… |\r\x1b\[K/g;
const MARKER =
  /\x1b\[2m(?<thinking>thinking > )|\x1b\[36m(?<answer>agent >)\x1b\[0m |\x1b\[2m⚙ (?<tool>[^(\x1b]+)\((?<input>[^\x1b]*)\)\x1b\[0m|\x1b\[2m(?<result>↳)\x1b\[0m |\x1b\[32m(?<done>✓)\x1b\[0m \x1b\[2mdone\x1b\[0m|\x1b\[31m✗\x1b\[0m \x1b\[2m(?<error>error[^\x1b]*)\x1b\[0m|\x1b\[2m\d+ tokens[^(\x1b]*\((?<usage>[^)\x1b]*)\)\x1b\[0m/g;
const RESET = '\x1b[0m';
/* eslint-enable no-control-regex */

export type StrandsOutput = {
  blocks: MessageContentBlock[];
  /** Usage footer, e.g. "200 in / 29 out / 50 cached: 10w 40r". Absent until the turn ends. */
  usage?: string;
};

function parseInput(input: string): unknown {
  try {
    return JSON.parse(input);
  } catch {
    return { input }; // cut short by the CLI
  }
}

export function parseStrandsOutput(raw: string): StrandsOutput {
  const text = raw.replace(SPINNER, '').replace(/\r\n/g, '\n');
  const markers = [...text.matchAll(MARKER)];
  const blocks: MessageContentBlock[] = [];
  let usage: string | undefined;
  let toolId = '';
  // Everything the CLI prints outside a section: startup warnings, then the error of a failed turn.
  let chatter = text.slice(0, markers[0]?.index);

  markers.forEach((marker, i) => {
    const groups = marker.groups ?? {};
    const body = text.slice(marker.index + marker[0].length, markers[i + 1]?.index);

    if (groups.thinking || groups.answer) {
      const [section, ...rest] = body.split(RESET);
      const content = section.trim();
      if (content) blocks.push({ type: groups.thinking ? 'thinking' : 'text', text: content });
      chatter += rest.join('');
    } else if (groups.tool) {
      toolId = `strands-tool-${i}`;
      blocks.push({ type: 'tool_use', id: toolId, name: groups.tool, input: parseInput(groups.input) });
    } else if (groups.usage) {
      usage = groups.usage;
      chatter += body;
    } else {
      // Tools run one at a time (see buildDockerExecArgs), so a result belongs to the latest call.
      const content = groups.result ? stripAnsi(body).trim() : (groups.error ?? '');
      blocks.push({ type: 'tool_result', toolUseId: toolId, content, isError: Boolean(groups.error) });
    }
  });

  const failure = stripAnsi(chatter).match(/^error: .*/m);
  if (failure) blocks.push({ type: 'text', text: failure[0] });
  return { blocks, usage };
}
