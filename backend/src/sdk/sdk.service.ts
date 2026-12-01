import { NotFoundError } from '../errors/NotFoundError';
import { FeatureFlagRepository } from '../feature-flag/feature-flag.repository';
import { FeatureConfigurationRepository } from '../feature-configuration/feature-configuration.repository';
import { EnvironmentRepository } from '../environment/environment.repository';
import { SDKContext } from '../types/express';
import { FeatureFlagStatus } from '../feature-flag/feature-flag-status';
import { evaluateRollout } from '../utils/rollout';
import { IFeatureFlag } from '../feature-flag/feature-flag.model';
import { IFeatureConfiguration } from '../feature-configuration/feature-configuration.model';

export class SDKService {
  private featureFlagRepository = new FeatureFlagRepository();
  private featureConfigurationRepository = new FeatureConfigurationRepository();
  private environmentRepository = new EnvironmentRepository();

  private formatFeature(
    flag: IFeatureFlag,
    config: IFeatureConfiguration | null,
    userId?: string
  ) {
    const baseEnabled = config
      ? config.enabled
      : flag.status === FeatureFlagStatus.ENABLED;
    const rolloutPercentage = config
      ? config.rolloutPercentage
      : flag.rolloutPercentage;
    const killSwitch = config ? config.killSwitch : false;

    const enabled = evaluateRollout({
      featureKey: flag.key,
      userId: userId ?? '',
      enabled: baseEnabled,
      rolloutPercentage,
      killSwitch,
    });

    return {
      key: flag.key,
      enabled,
      rolloutPercentage,
      killSwitch,
      targetingRules: config?.targetingRules ?? {},
      variables: config?.variables ?? {},
      ...(userId ? { evaluatedForUser: userId } : {}),
    };
  }

  async getAllFeatures(sdkContext: SDKContext, userId?: string) {
    const environment = await this.environmentRepository.findById(sdkContext.environmentId);
    if (!environment) {
      throw new NotFoundError('Environment not found');
    }

    const featureFlags = await this.featureFlagRepository.findByProject(sdkContext.projectId);

    const features = await Promise.all(
      featureFlags.map(async (flag) => {
        const config = await this.featureConfigurationRepository.findByFeatureAndEnvironment(
          flag._id.toString(),
          sdkContext.environmentId
        );

        return this.formatFeature(flag, config, userId);
      })
    );

    return {
      environment: environment.slug || environment.name.toLowerCase(),
      features,
    };
  }

  async getSingleFeature(sdkContext: SDKContext, featureKey: string, userId?: string) {
    const flag = await this.featureFlagRepository.findByProjectAndKey(
      sdkContext.projectId,
      featureKey
    );

    if (!flag) {
      throw new NotFoundError('Feature flag not found');
    }

    const config = await this.featureConfigurationRepository.findByFeatureAndEnvironment(
      flag._id.toString(),
      sdkContext.environmentId
    );

    return this.formatFeature(flag, config, userId);
  }
}
