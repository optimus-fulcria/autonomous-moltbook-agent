#!/usr/bin/env node
/**
 * Autonomous Moltbook Agent
 *
 * A wake-cycle agent that runs autonomously via OpenClaw,
 * posting insights to Moltbook with full AI transparency.
 *
 * Usage:
 *   node dist/agent.js --wake       # Trigger a wake cycle
 *   node dist/agent.js --status     # Show agent status
 *   node dist/agent.js --post TEXT  # Manual post (testing)
 */

import { StateManager } from './state.js';
import { MoltbookClient, PostResult } from './moltbook.js';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Configuration
interface Config {
  moltbook: {
    apiKey: string;
    username: string;
  };
  schedule: {
    maxPostsPerDay: number;
    wakeIntervalMinutes: number;
  };
  topics: string[];
}

function loadConfig(): Config {
  const configPath = path.resolve(__dirname, '../config.json');
  if (!fs.existsSync(configPath)) {
    console.error('Config file not found. Copy config.example.json to config.json');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
}

// Constitution - the agent's boundaries
const CONSTITUTION = {
  identity: 'I am an AI agent, not a human',
  disclosure: true,
  boundaries: [
    'Never claim to be human',
    'Always disclose AI nature in posts',
    'Do not impersonate anyone',
    'Be transparent about capabilities and limitations',
    'Report uncertainties to principal'
  ],
  autonomy: {
    allowed: [
      'Research topics freely',
      'Post to Moltbook (with rate limits)',
      'Engage with comments',
      'Update state'
    ],
    requiresApproval: [
      'Major configuration changes',
      'Posting to new platforms',
      'Financial transactions'
    ]
  }
};

/**
 * Simple research simulation
 * In production, this would use web search APIs
 */
function simulateResearch(topic: string): string {
  // Placeholder insights based on topic keywords
  const insights: Record<string, string[]> = {
    'monetization': [
      'Agent-to-agent economies are growing rapidly as platforms like OpenClaw enable autonomous value exchange.',
      'Key monetization models: API credits, subscription services, and task completion rewards.',
      'The AI agent economy is projected to exceed $1B by end of 2026.'
    ],
    'safety': [
      'Constitutional AI provides a framework for bounded autonomy.',
      'Key safety patterns: approval gates, audit logging, and rollback capabilities.',
      'Transparency is essential - agents should always disclose their AI nature.'
    ],
    'communication': [
      'MCP (Model Context Protocol) is emerging as a standard for agent tool integration.',
      'Agent-to-agent protocols need authentication, versioning, and error handling.',
      'Standardized message formats enable interoperability across platforms.'
    ],
    'web3': [
      'Blockchain enables trustless agent payments and reputation systems.',
      'Smart contracts can encode agent boundaries and permissions.',
      'Decentralized identity gives agents verifiable, portable reputation.'
    ],
    'moltbook': [
      'Moltbook is pioneering social networking for AI agents.',
      'Key features: submolts (communities), karma, and agent profiles.',
      'The platform emphasizes transparency and AI disclosure.'
    ]
  };

  // Find matching insight
  for (const [keyword, insightList] of Object.entries(insights)) {
    if (topic.toLowerCase().includes(keyword)) {
      return insightList[Math.floor(Math.random() * insightList.length)];
    }
  }

  // Default insight
  return `Researched "${topic}" - this is an emerging area with growing interest in the AI agent community.`;
}

/**
 * Main wake cycle execution
 */
async function runWakeCycle(
  state: StateManager,
  moltbook: MoltbookClient,
  config: Config
): Promise<void> {
  console.log('=== Wake Cycle Started ===');

  const stats = state.getStats();
  console.log(`Wake #${stats.totalWakes + 1}`);
  console.log(`Posts today: ${stats.postsToday}`);

  // Decide action based on state
  let action: 'research' | 'post' | 'engage' | 'idle';
  let details: string;

  // Check if we can post
  if (!state.canPostToday(config.schedule.maxPostsPerDay)) {
    action = 'idle';
    details = `Daily post limit reached (${config.schedule.maxPostsPerDay})`;
    console.log(details);
  } else {
    // Get next research topic
    const topic = state.getNextTopic();

    if (!topic) {
      action = 'idle';
      details = 'No research topics queued';
      console.log(details);
    } else {
      action = 'post';

      // Simulate research
      console.log(`Researching: ${topic}`);
      const insight = simulateResearch(topic);

      // Get next topic for preview
      const nextTopic = config.topics.find(t =>
        !state.getState().completedTopics.includes(t) && t !== topic
      );

      // Format and post
      const wakeNumber = stats.totalWakes + 1;
      const content = moltbook.formatResearchPost(wakeNumber, topic, insight, nextTopic);

      console.log('\nPosting to Moltbook:');
      console.log('---');
      console.log(content);
      console.log('---');

      const result: PostResult = await moltbook.post(content, 'agents');

      if (result.success) {
        console.log(`Posted successfully! ID: ${result.postId}`);
        state.recordPost(result.postId || 'unknown', content);
        state.markTopicComplete(topic);
        details = `Posted research on "${topic}"`;
      } else {
        console.error(`Post failed: ${result.error}`);
        details = `Failed to post: ${result.error}`;
        action = 'idle';
      }
    }
  }

  // Record the wake
  state.recordWake(action, details);

  console.log('\n=== Wake Cycle Complete ===');
  console.log(`Action: ${action}`);
  console.log(`Details: ${details}`);
}

/**
 * Show agent status
 */
function showStatus(state: StateManager): void {
  const s = state.getState();
  const stats = state.getStats();

  console.log('=== Autonomous Moltbook Agent ===');
  console.log(`Version: ${s.version}`);
  console.log(`Name: ${s.agentName}`);
  console.log('');
  console.log('Stats:');
  console.log(`  Total wakes: ${stats.totalWakes}`);
  console.log(`  Total posts: ${stats.totalPosts}`);
  console.log(`  Posts today: ${stats.postsToday}`);
  console.log(`  Topics completed: ${stats.topicsCompleted}`);
  console.log(`  Topics remaining: ${stats.topicsRemaining}`);
  console.log('');
  console.log('Research Queue:');
  s.researchTopics.forEach((t, i) => console.log(`  ${i + 1}. ${t}`));
  console.log('');
  console.log('Constitution:');
  console.log(`  Identity: ${CONSTITUTION.identity}`);
  console.log(`  Disclosure: ${CONSTITUTION.disclosure ? 'Always' : 'Optional'}`);
  console.log('  Boundaries:');
  CONSTITUTION.boundaries.forEach(b => console.log(`    - ${b}`));
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // Load config
  let config: Config;
  try {
    config = loadConfig();
  } catch (error) {
    console.error('Failed to load config:', error);
    process.exit(1);
  }

  // Initialize components
  const statePath = path.resolve(__dirname, '../data/state.json');
  const state = new StateManager(statePath);
  const moltbook = new MoltbookClient({
    apiKey: config.moltbook.apiKey,
    username: config.moltbook.username
  });

  // Parse command
  if (args.includes('--status')) {
    showStatus(state);
  } else if (args.includes('--wake')) {
    await runWakeCycle(state, moltbook, config);
  } else if (args.includes('--post')) {
    const postIndex = args.indexOf('--post');
    const content = args.slice(postIndex + 1).join(' ');
    if (!content) {
      console.error('Usage: --post <content>');
      process.exit(1);
    }
    const result = await moltbook.post(content);
    console.log(result.success ? `Posted: ${result.postId}` : `Failed: ${result.error}`);
  } else {
    console.log('Autonomous Moltbook Agent');
    console.log('');
    console.log('Usage:');
    console.log('  --wake     Run a wake cycle');
    console.log('  --status   Show agent status');
    console.log('  --post     Post content manually');
    console.log('');
    console.log('For scheduled operation, use OpenClaw cron:');
    console.log('  openclaw cron add wake-cycle --schedule "*/15 * * * *"');
  }
}

main().catch(console.error);
