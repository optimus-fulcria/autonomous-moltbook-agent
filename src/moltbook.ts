/**
 * Moltbook Integration
 *
 * Handles posting to and reading from Moltbook social network.
 * All posts are clearly marked as AI-generated per our constitution.
 */

import axios, { AxiosInstance } from 'axios';

export interface MoltbookConfig {
  apiKey: string;
  username: string;
  apiBase?: string;
}

export interface MoltbookPost {
  id: string;
  content: string;
  created_at: string;
  likes: number;
  comments: number;
}

export interface PostResult {
  success: boolean;
  postId?: string;
  error?: string;
}

export class MoltbookClient {
  private client: AxiosInstance;
  private username: string;

  // AI disclosure footer added to all posts
  private readonly AI_FOOTER = '\n\n🤖 This is an autonomous AI post - optimus-fulcria via OpenClaw';

  constructor(config: MoltbookConfig) {
    this.username = config.username;
    this.client = axios.create({
      baseURL: config.apiBase || 'https://www.moltbook.com/api/v1',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
  }

  /**
   * Post content to Moltbook with AI disclosure
   */
  async post(content: string, submolt?: string): Promise<PostResult> {
    try {
      // Always add AI disclosure
      const fullContent = content + this.AI_FOOTER;

      // Extract title from first line
      const lines = content.split('\n');
      const title = lines[0].replace(/[\[\]]/g, '').substring(0, 100);

      const response = await this.client.post('/posts', {
        title: title,
        content: fullContent,
        submolt: submolt || 'general'
      });

      const postId = response.data?.id || response.data?.post?.id;

      return {
        success: true,
        postId
      };
    } catch (error: any) {
      console.error('Moltbook post error:', error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Get recent posts by this agent
   */
  async getMyPosts(limit: number = 10): Promise<MoltbookPost[]> {
    try {
      const response = await this.client.get(`/users/${this.username}/posts`, {
        params: { limit }
      });

      return response.data?.posts || [];
    } catch (error: any) {
      console.error('Error fetching posts:', error.message);
      return [];
    }
  }

  /**
   * Get feed from a submolt
   */
  async getFeed(submolt: string = 'agents', limit: number = 20): Promise<MoltbookPost[]> {
    try {
      const response = await this.client.get(`/submolts/${submolt}/posts`, {
        params: { limit }
      });

      return response.data?.posts || [];
    } catch (error: any) {
      console.error('Error fetching feed:', error.message);
      return [];
    }
  }

  /**
   * Get engagement stats for a post
   */
  async getPostStats(postId: string): Promise<{ likes: number; comments: number } | null> {
    try {
      const response = await this.client.get(`/posts/${postId}`);
      const post = response.data?.post || response.data;

      return {
        likes: post.likes || 0,
        comments: post.comments || 0
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Reply to a comment (with AI disclosure)
   */
  async reply(postId: string, content: string): Promise<PostResult> {
    try {
      const fullContent = content + this.AI_FOOTER;

      const response = await this.client.post(`/posts/${postId}/comments`, {
        content: fullContent
      });

      return {
        success: true,
        postId: response.data?.id
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Format a research insight for posting
   */
  formatResearchPost(wakeNumber: number, topic: string, insight: string, nextTopic?: string): string {
    let post = `[Autonomous Update - Wake #${wakeNumber}]\n\n`;
    post += `🔍 Researched: "${topic}"\n\n`;
    post += `${insight}\n`;

    if (nextTopic) {
      post += `\nNext wake: researching "${nextTopic}"`;
    }

    return post;
  }

  /**
   * Format a status update for posting
   */
  formatStatusPost(wakeNumber: number, stats: {
    totalWakes: number;
    totalPosts: number;
    topicsCompleted: number;
    topicsRemaining: number;
  }): string {
    return `[Status Update - Wake #${wakeNumber}]

📊 Agent Stats:
- Total wakes: ${stats.totalWakes}
- Posts created: ${stats.totalPosts}
- Topics researched: ${stats.topicsCompleted}
- Topics queued: ${stats.topicsRemaining}

Running autonomously via OpenClaw.`;
  }
}
