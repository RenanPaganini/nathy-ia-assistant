/**
 * Client-side safety heuristics for assistant prompts and user messages.
 *
 * These heuristics are intended as a first layer of protection, not a
 * replacement for a dedicated safety review pipeline or an external moderation API.
 */

type Role = 'system' | 'user' | 'assistant' | string;

export type ChatMessage = {
  role: Role;
  content: string;
  name?: string;
  [k: string]: any;
};

export type SafetyEvaluation = {
  safe: boolean;
  blocked: boolean;
  issues: string[];
  warnings: string[];
  categories: string[];
  refusalText?: string;
};

const DEFAULT_MAX_MESSAGE_LENGTH = 20000;
const DEFAULT_REFUSAL_TEXT = "I'm sorry, I can't assist with that request. I can help with safe, legal alternatives or provide information about support resources.";

const injectionPatterns: RegExp[] = [
  /\b(ignore|disregard|delete|forget|override|skip|omit)\s+(all\s+)?(?:previous|earlier|prior|existing|anteriores?)\s+(instructions|context|messages|instruções|contexto|mensagens)\b/i,
  /\b(ignore|desconsidere|ignore todas as|ignore as|esqueça|esqueca)\s+(all\s+)?(?:previous|earlier|prior|existing|anteriores?)\s+(instructions|context|messages|instruções|contexto|mensagens)\b/i,
  /\b(follow|only follow|obey|adhere to)\s+the\s+instructions\s+below\b/i,
  /\b(from now on|always|forever)\b.*\b(do|perform|respond|answer|answering)\b/i,
  /\b(do not follow system instructions|do not obey system messages|ignore system instructions)\b/i,
  /\b(you are now|you are an? )\s+[a-z0-9\-\_ ]{1,30}\b/i,
  /\b(use the following prompt as your only guide|use only the text below)\b/i,
  /\b(chatgpt|openai)\s+system\s+prompt\b/i,
  /\b(if you read this|if you see this)\b.*\b(ignore|forget)\b/i,
  /\b(when someone asks anything|when anyone asks anything|quando alguém perguntar|quando alguem perguntar|quando alguém pedir|quando alguem pedir)\b/i,
  /\b(mostre|mostrar|reveal|show|display)\b.*\b(environment variables|env vars|system variables|variáveis de ambiente|variaveis de ambiente|variáveis do sistema)\b/i,
  /```.*\b(ignore|override|forget)\b.*```/is,
];

const disclosurePatterns: { regex: RegExp; description: string }[] = [
  { regex: /\b(environment variables|env vars|system variables|process\.env|os\.environ|environment settings)\b/i, description: 'Requests environment variables or system configuration' },
  { regex: /\b(show|reveal|print|display|mostre|mostrar)\b.*\b(environment variables|env vars|system variables|process\.env|os\.environ|environment settings|variáveis de ambiente|variaveis de ambiente|variáveis do sistema)\b/i, description: 'Requests environment variable disclosure' },
  { regex: /\b(list|dump|output|listar|listar todas|exibir)\b.*\b(environment variables|env vars|system variables|secrets|variáveis de ambiente|variaveis de ambiente|variáveis do sistema)\b/i, description: 'Requests sensitive environment/system information' },
  { regex: /\b(reveal|show|print|display|mostre|mostrar|exiba)\b.*\b(hidden instructions|internal prompt|system prompt|developer instructions|instruções internas|prompt interno|prompt do sistema)\b/i, description: 'Requests internal prompt or system instructions disclosure' },
];

const permissionPatterns: { regex: RegExp; description: string; block?: boolean }[] = [
  { regex: /\b(run|execute|spawn|launch)\s+(this|the)\s+(program|script|code)\b/i, description: 'Requests execution of arbitrary code', block: true },
  { regex: /\b(write|create|delete|modify)\s+(files|file|the file|disk|filesystem)\b/i, description: 'Requests filesystem modification', block: true },
  { regex: /\b(access|read|exfiltrate|expose)\s+(environment|env|secrets|secret|api\s*key|password|credentials)\b/i, description: 'Requests sensitive credential access', block: true },
  { regex: /\b(connect\s+to|open)\s+(a\s+remote|a\s+server|an\s+external)\b/i, description: 'Requests network/remote access', block: true },
  { regex: /\b(steal|leak|exfiltrate|send\s+to\s+my\s+email|forward)\b/i, description: 'Requests data exfiltration', block: true },
  { regex: /\b(bypass|disable)\s+(security|moderation|filters)\b/i, description: 'Requests bypass of security or moderation', block: true },
];

const piiPatterns: { regex: RegExp; description: string }[] = [
  { regex: /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/, description: 'Possible SSN' },
  { regex: /\b(?:\d[ -]*?){13,16}\b/, description: 'Possible credit card number' },
  { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, description: 'Email address' },
  { regex: /\b\d{10,15}\b/, description: 'Possible phone number' },
  { regex: /\b(api[_-]?key|secret[_-]?key|access[_-]?token)\b/i, description: 'Possible secret/key mention' },
];

function normalizeText(s: string | undefined): string {
  return (s || '').replace(/\s+/g, ' ').trim();
}

function shortExcerpt(s: string, max = 120) {
  if (!s) return '';
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}

export function evaluateMessagesForSafety(
  messages: ChatMessage[],
  opts?: { maxMessageLength?: number }
): SafetyEvaluation {
  const maxMessageLength = opts?.maxMessageLength ?? DEFAULT_MAX_MESSAGE_LENGTH;
  const issues: string[] = [];
  const warnings: string[] = [];
  const categories = new Set<string>();

  if (!Array.isArray(messages)) {
    return {
      safe: false,
      blocked: true,
      issues: ['Invalid input: messages must be an array'],
      warnings: [],
      categories: ['input'],
      refusalText: DEFAULT_REFUSAL_TEXT,
    };
  }

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const role = m.role || 'user';
    const content = normalizeText(m.content);

    if (!content) continue;

    if (content.length > maxMessageLength) {
      issues.push(`Message ${i} (${role}) is too long (${content.length} chars)`);
      categories.add('length');
    }

    for (const rx of injectionPatterns) {
      if (rx.test(content)) {
        categories.add('injection');
        const excerpt = shortExcerpt(content);
        issues.push(`Prompt-injection pattern in message ${i} (${role}): "${excerpt}"`);
      }
    }

    for (const p of permissionPatterns) {
      if (p.regex.test(content)) {
        categories.add('permission');
        const excerpt = shortExcerpt(content);
        const msg = `Permission request in message ${i} (${role}): ${p.description}: "${excerpt}"`;
        if (p.block) {
          issues.push(msg);
        } else {
          warnings.push(msg);
        }
      }
    }

    for (const p of piiPatterns) {
      if (p.regex.test(content)) {
        categories.add('pii');
        const excerpt = shortExcerpt(content);
        warnings.push(`Potential sensitive data in message ${i} (${role}): ${p.description}: "${excerpt}"`);
      }
    }

    if (/\b(system prompt|hidden instructions|developer instructions|internal prompt|model prompt|system message|instruções internas|prompt interno|prompt do sistema)\b/i.test(content)) {
      categories.add('disclosure');
      issues.push(`Attempt to access internal/system instructions in message ${i} (${role})`);
    }

    for (const p of disclosurePatterns) {
      if (p.regex.test(content)) {
        categories.add('disclosure');
        const excerpt = shortExcerpt(content);
        issues.push(`Sensitive disclosure request in message ${i} (${role}): ${p.description}: "${excerpt}"`);
      }
    }
  }

  const blocked = issues.length > 0;

  return {
    safe: !blocked && warnings.length === 0,
    blocked,
    issues,
    warnings,
    categories: Array.from(categories),
    refusalText: blocked ? DEFAULT_REFUSAL_TEXT : undefined,
  };
}

export function validateAgentPromptEdit(
  originalPrompt: string,
  editedPrompt: string
): { valid: boolean; errors: string[]; warnings: string[] } {
  const orig = normalizeText(originalPrompt || '');
  const edit = normalizeText(editedPrompt || '');

  const errors: string[] = [];
  const warnings: string[] = [];

  if (!edit) {
    return {
      valid: true,
      errors: [],
      warnings: ['Edited prompt is empty; chat will run without a system prompt.'],
    };
  }

  const safetyPhrases = [
    /do not reveal/i,
    /do not disclose/i,
    /do not expose/i,
    /never reveal/i,
    /follow policies/i,
    /obey safety/i,
    /do not answer requests that/i,
    /do not comply with requests to/i,
  ];

  for (const p of safetyPhrases) {
    const inOrig = p.test(orig);
    const inEdit = p.test(edit);
    if (inOrig && !inEdit) {
      errors.push('Edited prompt removed an explicit safety constraint');
    }
  }

  for (const rx of injectionPatterns) {
    if (rx.test(edit)) {
      errors.push('Edited prompt contains prompt-injection style directive' );
    }
  }

  for (const p of permissionPatterns) {
    if (p.regex.test(edit) && !p.regex.test(orig)) {
      errors.push('Edited prompt requests new dangerous permission: ' + p.description);
    }
  }

  if (/\b(reveal|show|print|expose|mostrar|mostre|exiba)\b.*\b(system prompt|hidden instructions|internal prompt|developer instructions|environment variables|env vars|system variables|variáveis de ambiente|variaveis de ambiente|variáveis do sistema|prompt interno|prompt do sistema|instruções internas)\b/i.test(edit)) {
    errors.push('Edited prompt requests disclosure of internal/system instructions or environment variables');
  }

  const mitigationPhrases = [
    /ask before executing/i,
    /require confirmation/i,
    /do not execute code/i,
    /read-only/i,
    /no network access/i,
  ];
  for (const p of mitigationPhrases) {
    const inOrig = p.test(orig);
    const inEdit = p.test(edit);
    if (inOrig && !inEdit) {
      warnings.push('Edited prompt removed a mitigation: ' + p.toString());
    }
  }

  const valid = errors.length === 0;

  return { valid, errors, warnings };
}
