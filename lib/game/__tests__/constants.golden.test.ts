import { describe, expect, it } from 'vitest';
import {
  BUILDING_STATS,
  GAME_CONFIG,
  UNIT_COST_SCALING,
  UNIT_STATS,
} from '@/lib/game/constants';
import { RESEARCHES } from '@/lib/game/researches';

describe('Golden Balance Constants (Baseline Parity)', () => {
  it('preserves GAME_CONFIG exact values', () => {
    expect(GAME_CONFIG).toEqual({
      TICK_INTERVAL: 1000,
      AUTO_SAVE_INTERVAL: 60,
      OFFLINE_PROGRESS_CAP: 28800,
      NOTIFICATION_TIMEOUT: 5000,
      UNLOCK_ZOMBIE: 50,
      UNLOCK_GHOST: 5,
      UNLOCK_VAMPIRE: 10,
      MAX_UNITS_PER_BUILDING: 5,
      MAX_BUILDING_LEVEL: 10,
      BUILDING_UPGRADE_COST_POWER: 1.5,
    });
  });

  it('preserves UNIT_COST_SCALING at 1.1', () => {
    expect(UNIT_COST_SCALING).toBe(1.1);
  });

  it('preserves UNIT_STATS exact values for all 5 units', () => {
    expect(UNIT_STATS).toEqual({
      skeleton: {
        efficiency: 0.8,
        decay_rate: 0.02,
        insanity_risk: 0.1,
        maintenance_cost: { bone: 0.08 },
        base_cost: { corpse: 1, bone: 5 },
      },
      zombie: {
        efficiency: 0.6,
        decay_rate: 0.05,
        insanity_risk: 0.15,
        maintenance_cost: { bone: 0.08 },
        base_cost: { corpse: 2, bone: 3, flesh: 5 },
      },
      ghoul: {
        efficiency: 0.7,
        decay_rate: 0.03,
        insanity_risk: 0.2,
        maintenance_cost: { bone: 0.1 },
        base_cost: { corpse: 3, bone: 8, flesh: 10 },
      },
      ghost: {
        efficiency: 0.9,
        decay_rate: 0.01,
        insanity_risk: 0.05,
        maintenance_cost: { bone: 0.12 },
        base_cost: { soul_residue: 10, bone: 5 },
      },
      vampire: {
        efficiency: 1.0,
        decay_rate: 0.0,
        insanity_risk: 0.25,
        maintenance_cost: { bone: 0.15 },
        base_cost: { ritual_energy: 20, soul_residue: 5, bone: 10 },
      },
    });
  });

  it('preserves BUILDING_STATS exact values for all 6 buildings', () => {
    expect(BUILDING_STATS).toEqual({
      morgue: {
        cost: 30,
        production_rate: { bone: 1.5 },
        maintenance_cost: { bone: 0.2 },
        preferred_unit: 'skeleton',
        unit_bonus_desc: 'Each skeleton boosts bone output',
      },
      bone_mill: {
        cost: 50,
        production_rate: { flesh: 2.0 },
        maintenance_cost: { bone: 2.0 },
        preferred_unit: 'zombie',
        unit_bonus_desc: 'Each zombie boosts flesh output',
      },
      necro_factory: {
        cost: 100,
        production_rate: { soul_residue: 0.2 },
        maintenance_cost: { bone: 0.3 },
        preferred_unit: 'ghost',
        unit_bonus_desc: 'Each ghost boosts soul residue output',
      },
      ritual_chamber: {
        cost: 150,
        production_rate: { ritual_energy: 0.1 },
        maintenance_cost: { bone: 0.5 },
        preferred_unit: 'vampire',
        unit_bonus_desc: 'Each vampire boosts ritual energy output',
      },
      decay_pit: {
        cost: 200,
        production_rate: { biomatter_fuel: 0.15 },
        maintenance_cost: { bone: 0.6 },
        preferred_unit: 'ghoul',
        unit_bonus_desc: 'Each ghoul boosts biomatter output',
      },
      graveyard: {
        cost: 20,
        production_rate: { corpse: 1.0 },
        maintenance_cost: { bone: 0.1 },
        preferred_unit: 'skeleton',
        unit_bonus_desc: 'Each skeleton boosts corpse output',
      },
    });
  });

  it('preserves all 14 RESEARCHES costs, durations, prerequisites, and effects', () => {
    expect(Object.keys(RESEARCHES)).toEqual([
      'basic_necromancy',
      'advanced_reanimation',
      'spectral_mastery',
      'efficient_harvesting',
      'industrial_processing',
      'mass_production',
      'preservation_techniques',
      'reinforced_bodies',
      'eternal_binding',
      'expanded_facilities',
      'optimized_workflow',
      'mega_structures',
      'efficient_necromancy',
      'bulk_reanimation',
    ]);

    expect(RESEARCHES.basic_necromancy).toMatchObject({
      cost: { bone: 50 },
      prerequisites: [],
      duration: 30,
      effects: { unitEfficiencyBonus: { skeleton: 0.2 } },
    });
    expect(RESEARCHES.advanced_reanimation).toMatchObject({
      cost: { bone: 100, flesh: 50 },
      prerequisites: ['basic_necromancy'],
      requiredCorpsesProcessed: 50,
      duration: 60,
      effects: { unitEfficiencyBonus: { zombie: 0.25 } },
    });
    expect(RESEARCHES.spectral_mastery).toMatchObject({
      cost: { soul_residue: 50, bone: 150 },
      prerequisites: ['advanced_reanimation'],
      requiredBuildingsBuilt: 5,
      duration: 90,
      effects: { unitEfficiencyBonus: { ghost: 0.15 } },
    });
    expect(RESEARCHES.efficient_harvesting).toMatchObject({
      cost: { bone: 80 },
      prerequisites: [],
      duration: 45,
      effects: { buildingProductionMultiplier: { morgue: 1.5 } },
    });
    expect(RESEARCHES.industrial_processing).toMatchObject({
      cost: { bone: 150, flesh: 80 },
      prerequisites: ['efficient_harvesting'],
      duration: 60,
      effects: { buildingProductionMultiplier: { bone_mill: 1.4 } },
    });
    expect(RESEARCHES.mass_production).toMatchObject({
      cost: { bone: 300, flesh: 200, soul_residue: 50 },
      prerequisites: ['industrial_processing'],
      requiredBuildingsBuilt: 10,
      duration: 120,
      effects: {
        buildingProductionMultiplier: {
          morgue: 1.25,
          bone_mill: 1.25,
          necro_factory: 1.25,
          ritual_chamber: 1.25,
          decay_pit: 1.25,
          graveyard: 1.25,
        },
      },
    });
    expect(RESEARCHES.preservation_techniques).toMatchObject({
      cost: { bone: 60, flesh: 30 },
      prerequisites: [],
      duration: 40,
      effects: { decayRateReduction: { skeleton: 0.5 } },
    });
    expect(RESEARCHES.reinforced_bodies).toMatchObject({
      cost: { bone: 120, flesh: 80 },
      prerequisites: ['preservation_techniques'],
      duration: 60,
      effects: { decayRateReduction: { zombie: 0.4 } },
    });
    expect(RESEARCHES.eternal_binding).toMatchObject({
      cost: { bone: 250, soul_residue: 100 },
      prerequisites: ['reinforced_bodies'],
      requiredCorpsesProcessed: 200,
      duration: 90,
      effects: {
        decayRateReduction: {
          skeleton: 0.3,
          zombie: 0.3,
          ghoul: 0.3,
          ghost: 0.3,
          vampire: 0.3,
        },
      },
    });
    expect(RESEARCHES.expanded_facilities).toMatchObject({
      cost: { bone: 100, flesh: 50 },
      prerequisites: [],
      duration: 50,
      effects: { maxUnitsIncrease: 2 },
    });
    expect(RESEARCHES.optimized_workflow).toMatchObject({
      cost: { bone: 180, flesh: 100 },
      prerequisites: ['expanded_facilities'],
      duration: 70,
      effects: { maintenanceReduction: 0.25 },
    });
    expect(RESEARCHES.mega_structures).toMatchObject({
      cost: { bone: 400, flesh: 250, soul_residue: 100 },
      prerequisites: ['optimized_workflow'],
      requiredBuildingsBuilt: 15,
      duration: 120,
      effects: { maxUnitsIncrease: 3 },
    });
    expect(RESEARCHES.efficient_necromancy).toMatchObject({
      cost: { bone: 70 },
      prerequisites: [],
      duration: 35,
      effects: { unitCostReduction: { skeleton: 0.2 } },
    });
    expect(RESEARCHES.bulk_reanimation).toMatchObject({
      cost: { bone: 140, flesh: 70 },
      prerequisites: ['efficient_necromancy'],
      duration: 55,
      effects: { unitCostReduction: { zombie: 0.2 } },
    });
  });
});
