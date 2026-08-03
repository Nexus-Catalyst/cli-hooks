"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readStableTranscriptLines = readStableTranscriptLines;
exports.readTranscriptLines = readTranscriptLines;
exports.textOfContent = textOfContent;
exports.extractLastExchange = extractLastExchange;
exports.buildTranscriptWindow = buildTranscriptWindow;
const fs_1 = require("fs");
/**
 * Wait for the transcript file to stop growing, then parse it.
 *
 * CC fires Stop before the turn's final assistant message is flushed to the
 * transcript (observed live 2026-07-11: a stored memory was exactly the turn
 * minus its 1,958-char wrap-up message). Poll the file size until it is
 * stable for one interval, bounded at ~2s total, then parse.
 */
async function readStableTranscriptLines(path, intervalMs = 250, maxChecks = 8) {
    // Sleep first, then compare: "stable" means a full quiet interval passed
    // after the last observed write, so a flush landing shortly after the Stop
    // event still gets picked up.
    let prevSize = -1;
    for (let i = 0; i < maxChecks; i++) {
        await new Promise((r) => setTimeout(r, intervalMs));
        let size;
        try {
            size = (0, fs_1.statSync)(path).size;
        }
        catch {
            return [];
        }
        if (size === prevSize)
            break;
        prevSize = size;
    }
    return readTranscriptLines(path);
}
/** Parse a CC transcript JSONL file. Returns [] on any read error (fail-open). */
function readTranscriptLines(path) {
    let raw;
    try {
        raw = (0, fs_1.readFileSync)(path, 'utf8');
    }
    catch {
        return [];
    }
    const out = [];
    for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed)
            continue;
        try {
            const obj = JSON.parse(trimmed);
            if (obj && (obj.type === 'user' || obj.type === 'assistant'))
                out.push(obj);
        }
        catch {
            // skip unparseable lines
        }
    }
    return out;
}
/** Concatenated text blocks of a message's content; '' when there are none. */
function textOfContent(content) {
    if (typeof content === 'string')
        return content;
    if (!Array.isArray(content))
        return '';
    return content
        .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('\n');
}
function realUserPromptText(line) {
    if (line.type !== 'user')
        return '';
    const text = textOfContent(line.message?.content).trim();
    if (!text)
        return '';
    if (text.startsWith('<system-reminder>'))
        return '';
    return text;
}
/**
 * The last turn's exchange: the final real user prompt, plus the concatenated
 * text of every assistant message after it (a turn with tool calls spreads its
 * prose across several assistant lines).
 */
function extractLastExchange(lines) {
    // Walk prompts newest-first and return the latest one that HAS assistant
    // text after it (scoped to the next prompt). CC appends the just-submitted
    // prompt to the transcript BEFORE firing UserPromptSubmit, so the newest
    // prompt usually has no response yet — the completed exchange is the one
    // before it.
    for (let i = lines.length - 1; i >= 0; i--) {
        const prompt = realUserPromptText(lines[i]);
        if (!prompt)
            continue;
        const parts = [];
        for (let j = i + 1; j < lines.length; j++) {
            if (realUserPromptText(lines[j]))
                break;
            if (lines[j].type !== 'assistant')
                continue;
            const text = textOfContent(lines[j].message?.content).trim();
            if (text)
                parts.push(text);
        }
        if (parts.length)
            return { prompt, response: parts.join('\n\n') };
    }
    return { prompt: '', response: '' };
}
/**
 * Role-labeled excerpt of the most recent exchanges, capped at maxChars.
 * Walks backward so the newest messages are always fully included.
 */
function buildTranscriptWindow(lines, maxChars) {
    const segments = [];
    let remaining = maxChars;
    for (let i = lines.length - 1; i >= 0 && remaining > 0; i--) {
        const line = lines[i];
        const text = line.type === 'user' ? realUserPromptText(line) : textOfContent(line.message?.content).trim();
        if (!text)
            continue;
        const role = line.type === 'user' ? 'User' : 'Assistant';
        const clipped = text.slice(0, remaining);
        segments.unshift(`${role}: ${clipped}`);
        remaining -= clipped.length + role.length + 2;
    }
    return segments.join('\n\n');
}
//# sourceMappingURL=transcript.js.map