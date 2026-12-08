import { getSupabaseClient, isCloudSaveConfigured } from '@/lib/supabase';
import { createCloudSavePayload, parseCloudSavePayload } from '@/lib/game/migration';
import type { GameState } from '@/types/game';
import type { ResearchState } from '@/types/research';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidSaveId(id: string): boolean {
  return UUID_REGEX.test(id.trim());
}

export function isCloudSaveAvailable(): boolean {
  return isCloudSaveConfigured;
}

// TODO(security): Migrate anonymous Save ID sharing to authenticated Supabase Auth HttpOnly cookie sessions with Row-Level Security.
export async function backupColonyToCloud(
  saveId: string,
  gameState: GameState,
  researchState: ResearchState,
): Promise<void> {
  if (!isValidSaveId(saveId)) {
    throw new Error('Invalid Save ID format (expected UUID).');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Cloud save is not configured in this environment.');
  }

  const payload = createCloudSavePayload(gameState, researchState);
  const { data: existing, error: checkError } = await supabase
    .from('saves')
    .select('id')
    .eq('id', saveId)
    .maybeSingle();

  if (checkError) throw checkError;

  const updatedAt = new Date().toISOString();
  if (existing) {
    const { error } = await supabase
      .from('saves')
      .update({
        state: payload,
        updated_at: updatedAt,
      })
      .eq('id', saveId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('saves').insert({
      id: saveId,
      state: payload,
      updated_at: updatedAt,
    });
    if (error) throw error;
  }
}

export async function restoreColonyFromCloud(
  saveId: string,
): Promise<{ game: GameState; research?: ResearchState } | null> {
  const trimmed = saveId.trim();
  if (!isValidSaveId(trimmed)) {
    throw new Error('Invalid Save ID format (expected UUID).');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Cloud save is not configured in this environment.');
  }

  const { data, error } = await supabase
    .from('saves')
    .select('state')
    .eq('id', trimmed)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return parseCloudSavePayload(data.state);
}
