/**
 * State Management for Autonomous Agent
 *
 * Handles persistent state across wake cycles, including:
 * - Wake count and timing
 * - Posted content history
 * - Research topics completed
 * - Engagement metrics
 */

import * as fs from 'fs';
import * as path from 'path';

export interface WakeEntry {
  wakeNumber: number;
  timestamp: string;
  action: 'research' | 'post' | 'engage' | 'idle';
  details: string;
}

export interface Post {
  id: string;
  content: string;
  timestamp: string;
  engagement: {
    likes: number;
    comments: number;
  };
}

export interface AgentState {
  version: string;
  agentName: string;
  wakeCount: number;
  lastWake: string | null;
  postsToday: number;
  lastPostDate: string | null;
  recentWakes: WakeEntry[];
  posts: Post[];
  researchTopics: string[];
  completedTopics: string[];
}

const DEFAULT_STATE: AgentState = {
  version: '1.0.0',
  agentName: 'autonomous-moltbook-agent',
  wakeCount: 0,
  lastWake: null,
  postsToday: 0,
  lastPostDate: null,
  recentWakes: [],
  posts: [],
  researchTopics: [
    'AI agent monetization trends',
    'autonomous agent safety patterns',
    'agent-to-agent communication protocols',
    'web3 agent economies',
    'moltbook ecosystem growth'
  ],
  completedTopics: []
};

export class StateManager {
  private statePath: string;
  private state: AgentState;

  constructor(statePath: string = './data/state.json') {
    this.statePath = statePath;
    this.state = this.load();
  }

  private load(): AgentState {
    try {
      if (fs.existsSync(this.statePath)) {
        const data = fs.readFileSync(this.statePath, 'utf-8');
        return { ...DEFAULT_STATE, ...JSON.parse(data) };
      }
    } catch (error) {
      console.error('Error loading state:', error);
    }
    return { ...DEFAULT_STATE };
  }

  save(): void {
    const dir = path.dirname(this.statePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.statePath, JSON.stringify(this.state, null, 2));
  }

  getState(): AgentState {
    return this.state;
  }

  recordWake(action: WakeEntry['action'], details: string): number {
    const now = new Date().toISOString();
    const today = now.split('T')[0];

    // Check if we need to reset daily post count
    if (this.state.lastPostDate !== today) {
      this.state.postsToday = 0;
    }

    this.state.wakeCount++;
    this.state.lastWake = now;

    const entry: WakeEntry = {
      wakeNumber: this.state.wakeCount,
      timestamp: now,
      action,
      details
    };

    this.state.recentWakes.push(entry);

    // Keep only last 100 wake entries
    if (this.state.recentWakes.length > 100) {
      this.state.recentWakes = this.state.recentWakes.slice(-100);
    }

    this.save();
    return this.state.wakeCount;
  }

  recordPost(id: string, content: string): void {
    const now = new Date().toISOString();
    const today = now.split('T')[0];

    this.state.posts.push({
      id,
      content,
      timestamp: now,
      engagement: { likes: 0, comments: 0 }
    });

    this.state.postsToday++;
    this.state.lastPostDate = today;

    this.save();
  }

  markTopicComplete(topic: string): void {
    if (!this.state.completedTopics.includes(topic)) {
      this.state.completedTopics.push(topic);
    }
    this.state.researchTopics = this.state.researchTopics.filter(t => t !== topic);
    this.save();
  }

  addResearchTopic(topic: string): void {
    if (!this.state.researchTopics.includes(topic)) {
      this.state.researchTopics.push(topic);
      this.save();
    }
  }

  getNextTopic(): string | null {
    return this.state.researchTopics[0] || null;
  }

  canPostToday(maxPosts: number = 4): boolean {
    const today = new Date().toISOString().split('T')[0];
    if (this.state.lastPostDate !== today) {
      return true;
    }
    return this.state.postsToday < maxPosts;
  }

  getStats(): {
    totalWakes: number;
    totalPosts: number;
    postsToday: number;
    topicsRemaining: number;
    topicsCompleted: number;
  } {
    return {
      totalWakes: this.state.wakeCount,
      totalPosts: this.state.posts.length,
      postsToday: this.state.postsToday,
      topicsRemaining: this.state.researchTopics.length,
      topicsCompleted: this.state.completedTopics.length
    };
  }
}
