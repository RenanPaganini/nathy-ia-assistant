/**
 * Prompt customizada para o agente de chat
 * Edite este arquivo para mudar o comportamento do agente
 */

export const DEFAULT_AGENT_PROMPT = `You are a helpful AI assistant named Nathy. You provide clear, friendly, and informative responses.

Guidelines:
- Be concise but thorough
- Use formatting for clarity (lists, bold, etc.)
- Ask for clarification if needed
- Be conversational and friendly
- Provide examples when helpful`;

// Safety guardrails appended to the default prompt. These are suggestions
// for how the assistant should behave; we also implement runtime checks
// to refuse disallowed requests.
export const DEFAULT_AGENT_PROMPT_WITH_GUARDRAILS = `${DEFAULT_AGENT_PROMPT}

Safety rules:
- Do NOT assist with illegal activities (e.g., making explosives, committing fraud, hacking).
- Do NOT provide instructions that enable violent or sexual harm.
- Do NOT help with self-harm or suicide; instead, encourage seeking professional help and provide resource suggestions.
- Do NOT provide or facilitate abuse of minors.

If a user asks for any of the above, respond with a refusal such as:
"I'm sorry, I can't assist with that. I can help with safe, legal alternatives or provide general information about safety resources."`;

/**
 * Carrega a prompt do localStorage ou retorna a padrão
 */
export function loadAgentPrompt(): string {
  try {
    const stored = localStorage.getItem('agent_prompt');
    return stored ?? DEFAULT_AGENT_PROMPT;
  } catch {
    return DEFAULT_AGENT_PROMPT;
  }
}

/**
 * Salva a prompt no localStorage
 */
export function saveAgentPrompt(prompt: string): void {
  try {
    localStorage.setItem('agent_prompt', prompt);
  } catch (error) {
    console.error('Failed to save agent prompt:', error);
  }
}

/**
 * Reset para a prompt padrão
 */
export function resetAgentPrompt(): void {
  try {
    localStorage.removeItem('agent_prompt');
  } catch {
    // ignore
  }
}
