import { DEFAULT_CASE_STUDIES } from '../data/defaultCases';
import { CASE_IMAGES_BUCKET, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CaseStudy, CaseStudyInput, WorkflowGraph } from '../types/caseStudy';
import { sanitizeWorkflowGraph } from './workflowGenerator';

const LOCAL_STORAGE_KEY = 'aivan_automations_case_studies_v4';

interface RawCaseRow extends Omit<CaseStudy, 'workflowGraph'> {
  workflowGraph?: unknown;
  workflow_graph?: unknown;
}

function normalizeRow(row: RawCaseRow): CaseStudy {
  const graph: WorkflowGraph | undefined =
    sanitizeWorkflowGraph(row.workflowGraph ?? row.workflow_graph) ?? undefined;

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    short_summary: row.short_summary,
    problem: row.problem,
    architecture: row.architecture,
    tech_stack: Array.isArray(row.tech_stack) ? row.tech_stack : [],
    key_metric: row.key_metric,
    results_breakdown: row.results_breakdown,
    images: Array.isArray(row.images) ? row.images : [],
    display_order: typeof row.display_order === 'number' ? row.display_order : 0,
    workflowGraph: graph,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function toSupabasePayload(input: CaseStudyInput) {
  return {
    title: input.title,
    category: input.category,
    short_summary: input.short_summary,
    problem: input.problem,
    architecture: input.architecture,
    tech_stack: input.tech_stack,
    key_metric: input.key_metric,
    results_breakdown: input.results_breakdown,
    images: input.images,
    ...(typeof input.display_order === 'number'
      ? { display_order: input.display_order }
      : {}),
    workflow_graph: input.workflowGraph ? sanitizeWorkflowGraph(input.workflowGraph) : null,
  };
}

function buildSeedCases(): CaseStudy[] {
  const now = new Date().toISOString();
  return DEFAULT_CASE_STUDIES.map((item, idx) => ({
    ...item,
    display_order: item.display_order ?? idx + 1,
    id: `seed-case-${idx + 1}`,
    created_at: now,
    updated_at: now,
  }));
}

function readLocalCases(): CaseStudy[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seeded = buildSeedCases();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as RawCaseRow[];
    if (!Array.isArray(parsed)) {
      const seeded = buildSeedCases();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return sortCases(parsed.map(normalizeRow));
  } catch {
    return buildSeedCases();
  }
}

function writeLocalCases(cases: CaseStudy[]): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sortCases(cases)));
}

function sortCases(cases: CaseStudy[]): CaseStudy[] {
  return [...cases].sort((a, b) => {
    if (a.display_order !== b.display_order) {
      return a.display_order - b.display_order;
    }
    return (b.created_at ?? '').localeCompare(a.created_at ?? '');
  });
}

export async function fetchCaseStudies(options?: {
  fallbackToSeedsIfEmpty?: boolean;
}): Promise<CaseStudy[]> {
  if (!isSupabaseConfigured || !supabase) {
    return readLocalCases();
  }

  const { data, error } = await supabase
    .from('case_studies')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Supabase fetchCaseStudies error:', error.message);
    if (options?.fallbackToSeedsIfEmpty) {
      return buildSeedCases();
    }
    throw new Error(error.message);
  }

  const rows = ((data ?? []) as RawCaseRow[]).map(normalizeRow);
  if (rows.length === 0 && options?.fallbackToSeedsIfEmpty) {
    return buildSeedCases();
  }
  return rows;
}

export async function createCaseStudy(input: CaseStudyInput): Promise<CaseStudy> {
  if (!isSupabaseConfigured || !supabase) {
    const cases = readLocalCases();
    const now = new Date().toISOString();
    const nextOrder =
      typeof input.display_order === 'number'
        ? input.display_order
        : cases.length > 0
          ? Math.max(...cases.map((c) => c.display_order)) + 1
          : 1;
    const created: CaseStudy = {
      ...input,
      display_order: nextOrder,
      workflowGraph: input.workflowGraph
        ? (sanitizeWorkflowGraph(input.workflowGraph) ?? undefined)
        : undefined,
      id: `local-${crypto.randomUUID()}`,
      created_at: now,
      updated_at: now,
    };
    writeLocalCases([...cases, created]);
    return created;
  }

  const { data, error } = await supabase
    .from('case_studies')
    .insert([toSupabasePayload(input)])
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return normalizeRow(data as RawCaseRow);
}

export async function updateCaseStudy(id: string, input: CaseStudyInput): Promise<CaseStudy> {
  if (!isSupabaseConfigured || !supabase) {
    const cases = readLocalCases();
    const now = new Date().toISOString();
    let updatedItem: CaseStudy | null = null;
    const next = cases.map((item) => {
      if (item.id === id) {
        updatedItem = {
          ...item,
          ...input,
          display_order:
            typeof input.display_order === 'number'
              ? input.display_order
              : item.display_order,
          workflowGraph: input.workflowGraph
            ? (sanitizeWorkflowGraph(input.workflowGraph) ?? undefined)
            : undefined,
          id,
          updated_at: now,
        };
        return updatedItem;
      }
      return item;
    });
    if (!updatedItem) {
      throw new Error('Case study not found.');
    }
    writeLocalCases(next);
    return updatedItem;
  }

  const { data, error } = await supabase
    .from('case_studies')
    .update(toSupabasePayload(input))
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return normalizeRow(data as RawCaseRow);
}

function extractStoragePath(publicUrl: string): string | null {
  const marker = `/storage/v1/object/public/${CASE_IMAGES_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
}

export async function deleteCaseStudy(id: string, imageUrls: string[] = []): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const cases = readLocalCases();
    writeLocalCases(cases.filter((item) => item.id !== id));
    return;
  }

  const { error } = await supabase.from('case_studies').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }

  // Best-effort cleanup of orphaned screenshots from Supabase Storage
  const paths = imageUrls
    .map(extractStoragePath)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await supabase.storage.from(CASE_IMAGES_BUCKET).remove(paths).catch(() => {});
  }
}

export async function reorderCaseStudies(orderedCases: CaseStudy[]): Promise<CaseStudy[]> {
  const normalized = orderedCases.map((item, idx) => ({
    ...item,
    display_order: idx + 1,
  }));

  if (!isSupabaseConfigured || !supabase) {
    const now = new Date().toISOString();
    const updated = normalized.map((item) => ({ ...item, updated_at: now }));
    writeLocalCases(updated);
    return updated;
  }

  const client = supabase;
  await Promise.all(
    normalized.map(async (item) => {
      const { error } = await client
        .from('case_studies')
        .update({ display_order: item.display_order })
        .eq('id', item.id);
      if (error) {
        throw new Error(error.message);
      }
    }),
  );

  return normalized;
}

export async function seedDefaultCaseStudies(): Promise<CaseStudy[]> {
  if (!isSupabaseConfigured || !supabase) {
    const seeded = buildSeedCases();
    writeLocalCases(seeded);
    return seeded;
  }

  const { data, error } = await supabase
    .from('case_studies')
    .insert(DEFAULT_CASE_STUDIES.map(toSupabasePayload))
    .select();

  if (error) {
    throw new Error(error.message);
  }
  return sortCases(((data ?? []) as RawCaseRow[]).map(normalizeRow));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read file ${file.name}`));
    reader.readAsDataURL(file);
  });
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_SUPABASE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_LOCAL_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB for localStorage safety

export async function uploadCaseImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported file type for "${file.name}". Only PNG, JPG, and WebP images are allowed (SVG is blocked for security).`,
    );
  }

  const maxBytes = isSupabaseConfigured ? MAX_SUPABASE_IMAGE_BYTES : MAX_LOCAL_IMAGE_BYTES;
  if (file.size > maxBytes) {
    const limitMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
    throw new Error(`"${file.name}" exceeds the ${limitMb} MB size limit.`);
  }

  if (!isSupabaseConfigured || !supabase) {
    return fileToDataUrl(file);
  }

  const extMap: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
  };
  const ext = extMap[file.type] ?? 'png';
  const safeName = file.name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]/g, '-')
    .slice(0, 40);
  const filePath = `cases/${Date.now()}-${safeName}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(CASE_IMAGES_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Upload failed for ${file.name}: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(CASE_IMAGES_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}
