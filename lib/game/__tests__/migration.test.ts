import { describe, expect, it } from 'vitest';
import {
  createCloudSavePayload,
  createInitialGameState,
  createInitialResearchState,
  migrateGameState,
  migrateResearchState,
  parseCloudSavePayload,
} from '@/lib/game/migration';

describe('lib/game/migration (v1 -> v2 backward compatibility)', () => {
  it('migrates a realistic v1 snake_case GameState save accurately', () => {
    const v1Save = {
      colony_name: 'Crypt Prime',
      save_id: '11111111-1111-4111-8111-111111111111',
      user_id: 'anon',
      resources: {
        corpse: 25,
        bone: 120,
        flesh: 40,
        soul_residue: 5,
        necrotic_cement: 0,
        biomatter_fuel: 0,
        magic_battery: 0,
        ritual_energy: 0,
      },
      resourceRates: { bone: 1.5 },
      units: [
        {
          id: 'u-1',
          type: 'skeleton',
          freshness: 88.5,
          efficiency: 0.8,
          decay_rate: 0.02,
          insanity_risk: 0.1,
          created_at: 5000,
          maintenance_cost: { bone: 0.08 },
          assigned_to: 'b-1',
        },
        {
          id: 'u-orphan',
          type: 'zombie',
          freshness: 75,
          efficiency: 0.6,
          decay_rate: 0.05,
          insanity_risk: 0.15,
          created_at: 6000,
          maintenance_cost: { bone: 0.08 },
          assigned_to: 'missing-building',
        },
      ],
      buildings: [
        {
          id: 'b-1',
          type: 'morgue',
          level: 2,
          efficiency: 1.2,
          production_rate: { bone: 1.5 },
          maintenance_cost: { bone: 0.2 },
          is_active: true,
          created_at: 4000,
          assigned_units: ['u-1', 'deleted-unit'],
        },
      ],
      productionChains: [{ id: 'legacy' }],
      unitCostMultipliers: { skeleton: 1.1 },
      unitCreatedCounts: { skeleton: 3, zombie: 1, ghoul: 0, ghost: 0, vampire: 0 },
      unitCurrentCounts: { skeleton: 99, zombie: 0, ghoul: 0, ghost: 0, vampire: 0 }, // drifted
      tick: 360,
      lastSaved: 9000,
      gamePhase: 'mid',
      totalCorpsesProcessed: 120,
      stats: {
        total_corpses_processed: 115,
        total_undead_created: 4,
        total_buildings_built: 1,
        uptime_seconds: 360,
      },
    };

    const migrated = migrateGameState(v1Save, 1, 10000);

    expect(migrated.colonyName).toBe('Crypt Prime');
    expect(migrated.saveId).toBe('11111111-1111-4111-8111-111111111111');
    expect(migrated.resources.bone).toBe(120);
    // Uses max(stats.total_corpses_processed, totalCorpsesProcessed)
    expect(migrated.stats.totalCorpsesProcessed).toBe(120);
    expect(migrated.stats.uptimeSeconds).toBe(360);
    // Recomputes live unitCurrentCounts from units array
    expect(migrated.unitCurrentCounts).toEqual({
      skeleton: 1,
      zombie: 1,
      ghoul: 0,
      ghost: 0,
      vampire: 0,
    });
    expect(migrated.unitCreatedCounts.skeleton).toBe(3);
    // Cleans orphan assignments in both directions
    expect(migrated.buildings[0].assignedUnits).toEqual(['u-1']);
    expect(migrated.units[0].assignedTo).toBe('b-1');
    expect(migrated.units[1].assignedTo).toBeUndefined();
    expect(migrated.units[0].decayRate).toBe(0.02);
    expect(migrated.buildings[0].isActive).toBe(true);
  });

  it('sanitizes corrupted inputs safely without throwing', () => {
    const corrupted = {
      resources: { corpse: -50, bone: Number.NaN },
      units: [{ id: 'bad', type: 'unknown_monster' }],
      buildings: [{ id: 'bad-b', type: 'space_station' }],
    };

    const migrated = migrateGameState(corrupted, 1, 5000);
    expect(migrated.resources.corpse).toBe(0);
    expect(migrated.resources.bone).toBe(0);
    expect(migrated.units).toEqual([]);
    expect(migrated.buildings).toEqual([]);
  });

  it('migrates v1 ResearchState and removes invalid or already-completed active research', () => {
    const v1Research = {
      completedResearches: ['basic_necromancy', 'bogus_id'],
      currentResearch: {
        researchId: 'basic_necromancy',
        startedAt: 1000,
        progress: 40,
      },
      availableResearches: ['efficient_harvesting'],
    };

    const migrated = migrateResearchState(v1Research, 1);
    expect(migrated.completedResearches).toEqual(['basic_necromancy']);
    expect(migrated.currentResearch).toBeNull();
  });

  it('parses both v1 raw cloud saves and v2 cloud envelopes', () => {
    const v1Cloud = { colony_name: 'Legacy Cloud', resources: { corpse: 42 } };
    const parsedV1 = parseCloudSavePayload(v1Cloud, 7000);
    expect(parsedV1.game.colonyName).toBe('Legacy Cloud');
    expect(parsedV1.game.resources.corpse).toBe(42);
    expect(parsedV1.research).toBeUndefined();

    const game = createInitialGameState(8000);
    game.colonyName = 'Modern Crypt';
    const research = createInitialResearchState();
    research.completedResearches = ['basic_necromancy'];

    const envelope = createCloudSavePayload(game, research);
    const parsedV2 = parseCloudSavePayload(envelope, 9000);
    expect(parsedV2.game.colonyName).toBe('Modern Crypt');
    expect(parsedV2.research?.completedResearches).toEqual(['basic_necromancy']);
  });
});
