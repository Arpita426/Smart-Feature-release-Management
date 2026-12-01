import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRollout, getRolloutBucket } from '../src/utils/rollout';

const UNIQUE_USER_IDS = Array.from({ length: 1000 }, (_, i) => `user-${i + 1}`);

function countEnabled(featureKey: string, rolloutPercentage: number, enabled = true, killSwitch = false): number {
  let count = 0;
  for (const userId of UNIQUE_USER_IDS) {
    if (
      evaluateRollout({
        featureKey,
        userId,
        enabled,
        rolloutPercentage,
        killSwitch,
      })
    ) {
      count++;
    }
  }
  return count;
}

describe('Percentage-based rollout evaluation', () => {
  it('returns 0 enabled users at 0% rollout', () => {
    assert.equal(countEnabled('new-checkout', 0), 0);
  });

  it('returns all 1,000 enabled users at 100% rollout', () => {
    assert.equal(countEnabled('new-checkout', 100), 1000);
  });

  it('distributes approximately 20% of 1,000 users at 20% rollout', () => {
    const enabled = countEnabled('new-checkout', 20);
    assert.ok(
      enabled >= 160 && enabled <= 240,
      `Expected ~200 enabled users at 20% rollout, got ${enabled}`
    );
  });

  it('distributes approximately 50% of 1,000 users at 50% rollout', () => {
    const enabled = countEnabled('new-checkout', 50);
    assert.ok(
      enabled >= 450 && enabled <= 550,
      `Expected ~500 enabled users at 50% rollout, got ${enabled}`
    );
  });

  it('covers all 100 buckets uniformly across 1,000 sequential user IDs', () => {
    const buckets = new Set(UNIQUE_USER_IDS.map((id) => getRolloutBucket('new-checkout', id)));
    assert.equal(buckets.size, 100);
  });

  it('evaluates the same user consistently across 100 repeated evaluations', () => {
    const first = evaluateRollout({
      featureKey: 'new-checkout',
      userId: 'user-42',
      enabled: true,
      rolloutPercentage: 50,
    });

    for (let i = 0; i < 100; i++) {
      const current = evaluateRollout({
        featureKey: 'new-checkout',
        userId: 'user-42',
        enabled: true,
        rolloutPercentage: 50,
      });
      assert.equal(current, first);
    }
  });

  it('updates eligible user population monotonically as rollout percentage increases', () => {
    const enabledAt20 = new Set(
      UNIQUE_USER_IDS.filter((userId) =>
        evaluateRollout({
          featureKey: 'new-checkout',
          userId,
          enabled: true,
          rolloutPercentage: 20,
        })
      )
    );
    const enabledAt50 = new Set(
      UNIQUE_USER_IDS.filter((userId) =>
        evaluateRollout({
          featureKey: 'new-checkout',
          userId,
          enabled: true,
          rolloutPercentage: 50,
        })
      )
    );

    assert.ok(enabledAt50.size > enabledAt20.size);
    for (const userId of enabledAt20) {
      assert.equal(enabledAt50.has(userId), true);
    }
  });

  it('never enables a disabled flag regardless of rollout percentage', () => {
    assert.equal(countEnabled('new-checkout', 100, false, false), 0);
    assert.equal(countEnabled('new-checkout', 50, false, false), 0);
  });

  it('never enables a flag with killSwitch enabled regardless of rollout percentage', () => {
    assert.equal(countEnabled('new-checkout', 100, true, true), 0);
  });

  it('buckets the same users independently across different feature keys', () => {
    const bucketsA = UNIQUE_USER_IDS.slice(0, 50).map((id) => getRolloutBucket('dark-mode', id));
    const bucketsB = UNIQUE_USER_IDS.slice(0, 50).map((id) => getRolloutBucket('new-checkout', id));
    assert.notDeepEqual(bucketsA, bucketsB);
  });
});
