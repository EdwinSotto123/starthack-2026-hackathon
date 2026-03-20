/**
 * Shared helpers for all agents.
 */

import { AzureChatOpenAI } from '@langchain/openai';

/** Parse the instance name from the full Azure OpenAI endpoint URL. */
function parseInstanceName(endpoint: string): string {
  return endpoint
    .replace(/^https?:\/\//, '')
    .replace(/\.openai\.azure\.com\/?.*$/, '');
}

/** Build a configured AzureChatOpenAI instance pointing at gpt-5.2-chat. */
export function buildLLM(): AzureChatOpenAI {
  return new AzureChatOpenAI({
    azureOpenAIApiKey: process.env.AZURE_OPENAI_KEY!,
    azureOpenAIApiInstanceName: parseInstanceName(process.env.AZURE_OPENAI_ENDPOINT || ''),
    azureOpenAIApiDeploymentName: process.env.AGENT_MODEL || 'gpt-5.2-chat',
    azureOpenAIApiVersion: '2025-01-01-preview',
  });
}
