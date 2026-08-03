"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readGrokLastExchange = readGrokLastExchange;
const fs_1 = require("fs");
/**
 * The last complete exchange in a Grok session transcript.
 *
 * Grok logs the conversation as ACP session-update events in `updates.jsonl`,
 * one JSON object per line. The user's prompt is a `user_message_chunk`, the
 * model's answer is a run of `agent_message_chunk`s, and `agent_thought_chunk`
 * is reasoning we skip. We join every agent_message_chunk that follows the
 * final user_message_chunk.
 *
 * Returns undefined when the transcript holds no complete exchange yet.
 */
function readGrokLastExchange(transcriptPath) {
    if (!transcriptPath || !(0, fs_1.existsSync)(transcriptPath))
        return undefined;
    let raw;
    try {
        raw = (0, fs_1.readFileSync)(transcriptPath, 'utf8');
    }
    catch {
        return undefined;
    }
    let prompt = '';
    let promptSeen = false;
    const responseParts = [];
    for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed)
            continue;
        let update;
        try {
            update = JSON.parse(trimmed).params?.update;
        }
        catch {
            continue;
        }
        if (!update)
            continue;
        const text = update.content?.text ?? '';
        if (update.sessionUpdate === 'user_message_chunk') {
            // A new prompt after a response means a new turn — reset what we collected.
            if (responseParts.length > 0) {
                prompt = text;
                responseParts.length = 0;
            }
            else {
                prompt += text;
            }
            promptSeen = true;
        }
        else if (update.sessionUpdate === 'agent_message_chunk' && promptSeen) {
            responseParts.push(text);
        }
    }
    const response = responseParts.join('').trim();
    prompt = prompt.trim();
    if (!prompt || !response)
        return undefined;
    return { prompt, response };
}
//# sourceMappingURL=grok.js.map