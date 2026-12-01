import crypto from 'crypto';

export interface RolloutEvaluationInput {
  featureKey: string;
  userId: string;
  enabled: boolean;
  rolloutPercentage: number;
  killSwitch?: boolean;
}

/**
 * Computes a deterministic bucket in [0, 99] for a (featureKey, userId) pair.
 * Uses SHA-256 so sequential/patterned user IDs distribute uniformly across
 * all 100 buckets and different feature flags bucket independently.
 */
export function getRolloutBucket(featureKey: string, userId: string): number {
  const digest = crypto
    .createHash('sha256')
    .update(`${featureKey}:${userId}`)
    .digest();

  return digest.readUInt32BE(0) % 100;
}

/**
 * Evaluates whether a feature flag is enabled for a specific user based on
 * its enabled status, killSwitch, and percentage-based rollout.
 */
export function evaluateRollout(input: RolloutEvaluationInput): boolean {
  if (!input.enabled || input.killSwitch) {
    return false;
  }

  const percentage = input.rolloutPercentage ?? 0;
  if (percentage <= 0) {
    return false;
  }
  if (percentage >= 100) {
    return true;
  }

  if (!input.userId || !input.userId.trim()) {
    return false;
  }

  return getRolloutBucket(input.featureKey, input.userId) < percentage;
}
