import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  Edit3,
  ImagePlus,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { signOutAdmin, type AdminUser } from '../services/auth';
import {
  createCaseStudy,
  deleteCaseStudy,
  fetchCaseStudies,
  reorderCaseStudies,
  seedDefaultCaseStudies,
  updateCaseStudy,
  uploadCaseImage,
} from '../services/caseStudies';
import {
  buildFallbackGraphFromStack,
  GEMINI_MODEL,
  generateLocalSmartGraph,
  generateWorkflowGraphWithAI,
  isGeminiConfigured,
  sanitizeWorkflowGraph,
} from '../services/workflowGenerator';
import type { CaseStudy, CaseStudyInput } from '../types/caseStudy';
import { BranchedWorkflowDiagram, CaseCoverImage } from './CaseCoverPlaceholder';

interface AdminDashboardProps {
  user: AdminUser;
  onSignOut: () => void;
}

const CATEGORY_PRESETS = [
  'Lead Qualification',
  'Data & Analytics',
  'Ops & Monitoring',
  'Outbound Ops',
  'Finance & Ops',
];

const TECH_PRESETS = [
  'ManyChat IG',
  'WhatsApp API',
  'n8n AI Classifier',
  'Python + Gemini',
  'Google Sheets CRM',
  'Calendar Auto-Book',
  'Telegram Alerts',
  'Notion & SQL',
  'Apify Scraper',
  'Outreach Tracker',
];

function emptyFormState(): CaseStudyInput {
  const defaultStack = ['ManyChat IG', 'n8n AI Router', 'Google Sheets CRM', 'Calendar Sync', 'Telegram Alerts'];
  return {
    title: '',
    category: 'Lead Qualification',
    short_summary: '',
    problem: '',
    architecture: '',
    tech_stack: defaultStack,
    key_metric: '',
    results_breakdown: '',
    images: [],
    workflowGraph: buildFallbackGraphFromStack(defaultStack, 'Lead Qualification'),
  };
}

export function AdminDashboard({ user, onSignOut }: AdminDashboardProps) {
  const [cases, setCases] = useState<CaseStudy[]>([]);
  const [loading, setLoading] = useState(true);
  const [reordering, setReordering] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Modal editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CaseStudyInput>(emptyFormState());
  const [techInput, setTechInput] = useState('ManyChat IG, n8n AI Router, Google Sheets CRM, Calendar Sync, Telegram Alerts');
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  // AI Architecture Generator & JSON editor state
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingGraph, setGeneratingGraph] = useState(false);
  const [graphEngine, setGraphEngine] = useState<'edge-function' | 'gemini' | 'local' | null>(
    null,
  );
  const [activeModelBadge, setActiveModelBadge] = useState<string | null>(null);
  const [graphStatus, setGraphStatus] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [showJsonEditor, setShowJsonEditor] = useState(false);
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState('');

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  };

  const loadCases = useCallback(async (autoSeedIfEmpty = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCaseStudies({ fallbackToSeedsIfEmpty: false });
      if (data.length === 0 && autoSeedIfEmpty) {
        const seeded = await seedDefaultCaseStudies();
        setCases(seeded);
        showToast('Seeded 4 default B2B case studies.');
      } else {
        setCases(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load case studies.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCases(true);
  }, [loadCases]);

  const openCreateModal = () => {
    const initial = emptyFormState();
    setEditingId(null);
    setForm(initial);
    setTechInput(initial.tech_stack.join(', '));
    setAiPrompt('');
    setGraphEngine(null);
    setActiveModelBadge(null);
    setGraphStatus(null);
    setShowJsonEditor(false);
    setJsonDraft(JSON.stringify(initial.workflowGraph, null, 2));
    setJsonError('');
    setEditorOpen(true);
  };

  const openEditModal = (item: CaseStudy) => {
    const resolvedGraph =
      item.workflowGraph ?? buildFallbackGraphFromStack(item.tech_stack, item.category);
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      short_summary: item.short_summary,
      problem: item.problem,
      architecture: item.architecture,
      tech_stack: item.tech_stack,
      key_metric: item.key_metric,
      results_breakdown: item.results_breakdown,
      images: item.images,
      workflowGraph: resolvedGraph,
    });
    setTechInput(item.tech_stack.join(', '));
    setAiPrompt('');
    setGraphEngine(null);
    setActiveModelBadge(null);
    setGraphStatus(null);
    setShowJsonEditor(false);
    setJsonDraft(JSON.stringify(resolvedGraph, null, 2));
    setJsonError('');
    setEditorOpen(true);
  };

  const handleGenerateArchitecture = async () => {
    setGeneratingGraph(true);
    setGraphStatus(null);
    setJsonError('');
    try {
      const result = await generateWorkflowGraphWithAI({
        title: form.title,
        category: form.category,
        problem: form.problem,
        architecture: form.architecture,
        techStack: parseTechTags(techInput),
        customPrompt: aiPrompt.trim() || undefined,
      });
      setForm((prev) => ({ ...prev, workflowGraph: result.graph }));
      setJsonDraft(JSON.stringify(result.graph, null, 2));
      setGraphEngine(result.engine);
      if (result.engine === 'edge-function' || result.engine === 'gemini') {
        const prefix = result.engine === 'edge-function' ? 'Secure Proxy' : 'Live';
        const badgeText = result.fallbackFrom
          ? `${prefix}: ${result.model} (fallback from ${result.fallbackFrom.status})`
          : `${prefix}: ${result.model}`;
        setActiveModelBadge(badgeText);
        setGraphStatus({
          type: 'success',
          message: result.fallbackFrom
            ? `${badgeText} · Generated ${result.graph.nodes.length} nodes & ${result.graph.edges.length} edges after ${result.fallbackFrom.model} returned HTTP ${result.fallbackFrom.status}.`
            : `${badgeText} · Generated ${result.graph.nodes.length} nodes & ${result.graph.edges.length} edges.`,
        });
      } else {
        setActiveModelBadge('Local Smart Parser');
        setGraphStatus({
          type: 'info',
          message:
            'Local Smart Parser used (VITE_GEMINI_API_KEY is empty in .env). Add your key and restart dev server for live Gemini.',
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to generate workflow architecture.';
      setGraphStatus({
        type: 'error',
        message: msg,
      });
    } finally {
      setGeneratingGraph(false);
    }
  };

  const handleUseLocalFallback = () => {
    const graph = generateLocalSmartGraph({
      title: form.title,
      category: form.category,
      problem: form.problem,
      architecture: form.architecture,
      techStack: parseTechTags(techInput),
      customPrompt: aiPrompt.trim() || undefined,
    });
    setForm((prev) => ({ ...prev, workflowGraph: graph }));
    setJsonDraft(JSON.stringify(graph, null, 2));
    setGraphEngine('local');
    setActiveModelBadge('Local Smart Fallback');
    setJsonError('');
    setGraphStatus({
      type: 'info',
      message: `Applied Local Smart Fallback (${graph.nodes.length} nodes).`,
    });
  };

  const handleJsonDraftChange = (value: string) => {
    setJsonDraft(value);
    try {
      const parsed = JSON.parse(value) as unknown;
      const sanitized = sanitizeWorkflowGraph(parsed);
      if (!sanitized) {
        setJsonError('JSON must contain a non-empty "nodes" array and valid "edges".');
        return;
      }
      setJsonError('');
      setForm((prev) => ({ ...prev, workflowGraph: sanitized }));
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax.');
    }
  };

  const parseTechTags = (raw: string): string[] =>
    Array.from(
      new Set(
        raw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    );

  const toggleTechPreset = (tag: string) => {
    const current = parseTechTags(techInput);
    const exists = current.some((t) => t.toLowerCase() === tag.toLowerCase());
    const next = exists
      ? current.filter((t) => t.toLowerCase() !== tag.toLowerCase())
      : [...current, tag];
    setTechInput(next.join(', '));
    setForm((prev) => ({ ...prev, tech_stack: next }));
  };

  const handleImageFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploadingImages(true);
    setError('');
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadCaseImage(file);
        uploadedUrls.push(url);
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls],
      }));
      showToast(
        `Uploaded ${uploadedUrls.length} image${uploadedUrls.length > 1 ? 's' : ''}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const removeImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const setAsCover = (index: number) => {
    setForm((prev) => {
      if (index <= 0 || index >= prev.images.length) return prev;
      const next = [...prev.images];
      const [chosen] = next.splice(index, 1);
      return { ...prev, images: [chosen, ...next] };
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    const payload: CaseStudyInput = {
      ...form,
      title: form.title.trim(),
      category: form.category.trim(),
      short_summary: form.short_summary.trim(),
      problem: form.problem.trim(),
      architecture: form.architecture.trim(),
      key_metric: form.key_metric.trim(),
      results_breakdown: form.results_breakdown.trim(),
      tech_stack: parseTechTags(techInput),
    };

    try {
      if (editingId) {
        await updateCaseStudy(editingId, payload);
        showToast('Case study updated.');
      } else {
        await createCaseStudy(payload);
        showToast('Case study created.');
      }
      setEditorOpen(false);
      await loadCases(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save case study.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: CaseStudy) => {
    const confirmed = window.confirm(`Delete "${item.title}"? This action cannot be undone.`);
    if (!confirmed) return;

    try {
      await deleteCaseStudy(item.id, item.images);
      setCases((prev) => prev.filter((c) => c.id !== item.id));
      showToast('Case study deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete case study.');
    }
  };

  const handleMoveCase = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= cases.length || reordering) return;

    const nextOrder = [...cases];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);

    // Optimistic UI update with sequential display_order 1..N
    const optimistic = nextOrder.map((c, idx) => ({ ...c, display_order: idx + 1 }));
    setCases(optimistic);
    setReordering(true);
    setError('');

    try {
      const persisted = await reorderCaseStudies(nextOrder);
      setCases(persisted);
      showToast(`Moved "${moved.title}" to position #${targetIndex + 1}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reorder case studies.');
      await loadCases(false);
    } finally {
      setReordering(false);
    }
  };

  const isCaseComplete = (item: CaseStudy): boolean => {
    const hasGraph = Boolean(item.workflowGraph && item.workflowGraph.nodes.length >= 4);
    const hasResults = item.results_breakdown.trim().length > 20;
    const isCustomOrWithMedia = item.images.length > 0 || !item.id.startsWith('seed-case-');
    return hasGraph && hasResults && isCustomOrWithMedia;
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setError('');
    try {
      await seedDefaultCaseStudies();
      await loadCases(false);
      showToast('4 default case studies seeded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to seed default cases.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    onSignOut();
  };

  const activeTags = parseTechTags(techInput);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      {/* Top Admin Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#09090B]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-400/30 bg-indigo-500/15 text-indigo-400">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-white">AIvan Admin</span>
              <span className="ml-2.5 hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
                {isSupabaseConfigured ? 'Supabase Live' : 'Local Demo Mode'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-xs text-zinc-400 md:inline">{user.email}</span>
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Public Site
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-zinc-300 transition-colors hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Toast & Error Alerts */}
        {toast && (
          <div className="mb-6 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200">
            {toast}
          </div>
        )}
        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* Action Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Case Studies Manager</h1>
            <p className="mt-1 text-sm text-zinc-400">
              Create, reorder, edit, and upload screenshots for your public portfolio carousel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {cases.length === 0 && (
              <button
                type="button"
                onClick={handleSeedDefaults}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50"
              >
                {seeding ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-amber-400" />
                )}
                Seed 4 Default Cases
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(99,102,241,0.3)] transition-colors hover:bg-indigo-400"
            >
              <Plus className="h-4 w-4" />
              New Case Study
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.07] bg-obsidian-900 p-4">
            <p className="text-xs text-zinc-400">Published Case Studies</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white">{cases.length}</p>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-obsidian-900 p-4">
            <p className="text-xs text-zinc-400">Uploaded Screenshots</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white">
              {cases.reduce((acc, c) => acc + c.images.length, 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-obsidian-900 p-4">
            <p className="text-xs text-zinc-400">Backend Storage</p>
            <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold text-emerald-300">
              <Database className="h-4 w-4" />
              {isSupabaseConfigured ? 'Supabase PostgreSQL + Storage' : 'LocalStorage (Demo)'}
            </p>
          </div>
        </div>

        {/* Case Study List */}
        {loading ? (
          <div className="flex items-center justify-center py-20 text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading case studies...
          </div>
        ) : cases.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-obsidian-900/60 p-12 text-center">
            <p className="text-sm text-zinc-400">No case studies found in your database.</p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={handleSeedDefaults}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                Seed 4 Default Cases
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
              >
                <Plus className="h-4 w-4" />
                Create Manually
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {cases.map((item, idx) => {
              const complete = isCaseComplete(item);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-obsidian-900 p-4 transition-colors hover:border-white/15 sm:flex-row sm:items-center"
                >
                  {/* Quick Priority Reorder Controls */}
                  <div className="flex shrink-0 items-center gap-1 sm:flex-col">
                    <button
                      type="button"
                      onClick={() => handleMoveCase(idx, 'up')}
                      disabled={idx === 0 || reordering}
                      title="Move up (higher priority)"
                      aria-label={`Move ${item.title} up`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-[#4CD7F6]/50 hover:bg-[#4CD7F6]/15 hover:text-[#4CD7F6] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <span className="min-w-[24px] text-center font-mono text-[11px] font-semibold text-zinc-400">
                      #{item.display_order}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMoveCase(idx, 'down')}
                      disabled={idx === cases.length - 1 || reordering}
                      title="Move down (lower priority)"
                      aria-label={`Move ${item.title} down`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-[#4CD7F6]/50 hover:bg-[#4CD7F6]/15 hover:text-[#4CD7F6] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Thumbnail */}
                  <div className="h-24 w-full shrink-0 overflow-hidden rounded-xl border border-white/[0.07] bg-obsidian-950 sm:w-40">
                    <CaseCoverImage
                      src={item.images[0]}
                      alt={item.title}
                      category={item.category}
                      techStack={item.tech_stack}
                      workflowGraph={item.workflowGraph}
                      compact
                    />
                  </div>

                  {/* Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          complete
                            ? 'border-[#4EDEA3]/30 bg-[#00885D]/20 text-[#4EDEA3]'
                            : 'border-amber-400/25 bg-amber-500/10 text-amber-300'
                        }`}
                      >
                        {complete ? '● Complete' : '○ Draft / Template'}
                      </span>
                      <span className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                        {item.category}
                      </span>
                      <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
                        {item.key_metric}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        {item.images.length} img{item.images.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <h2 className="mt-1.5 truncate text-base font-semibold text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1 line-clamp-1 text-xs text-zinc-400">{item.short_summary}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Create / Edit Case Study Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-obsidian-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <h2 className="text-lg font-semibold text-white">
                {editingId ? 'Edit Case Study' : 'Create New Case Study'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Case Study Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., AI Instagram & WhatsApp Lead Qualification Engine"
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    list="category-presets"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Lead Qualification"
                    className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                  />
                  <datalist id="category-presets">
                    {CATEGORY_PRESETS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Key Metric Badge *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.key_metric}
                    onChange={(e) => setForm({ ...form, key_metric: e.target.value })}
                    placeholder="e.g., +42% Lead Conversion or 18 hrs/wk Saved"
                    className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 font-mono text-sm text-emerald-300 placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Short Problem Summary (Shown on Carousel Card) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.short_summary}
                  onChange={(e) => setForm({ ...form, short_summary: e.target.value })}
                  placeholder="1-2 concise sentences explaining what was automated and why."
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  The Problem (Detailed Modal Section) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.problem}
                  onChange={(e) => setForm({ ...form, problem: e.target.value })}
                  placeholder="Describe the client's bottleneck, lost revenue, or manual workload before automation..."
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  How It Was Built (Architecture &amp; Stack) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.architecture}
                  onChange={(e) => setForm({ ...form, architecture: e.target.value })}
                  placeholder="Walk through triggers, LLM prompts, API integrations, error handling, and CRM sync..."
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {/* AI Architecture Generator + Live Dynamic DAG Preview + Editable JSON */}
              <div className="space-y-4 rounded-xl border border-[#C0C1FF]/18 bg-obsidian-950/75 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-white">
                      Dynamic Workflow Architecture (AI Generator + JSON)
                    </label>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Reads Title, Problem &amp; Architecture above (or your rough prompt below) to
                      build a unique multi-stage DAG.
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-[#4CD7F6]">
                    {activeModelBadge ??
                      (isGeminiConfigured ? `Live: ${GEMINI_MODEL}` : 'Local Smart Parser')}
                  </span>
                </div>

                {/* Inline Live API / Fallback Status Banner (Always Visible Inside Modal) */}
                {graphStatus && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 font-mono text-[11px] ${
                      graphStatus.type === 'success'
                        ? 'border-[#4EDEA3]/30 bg-[#00885D]/15 text-[#4EDEA3]'
                        : graphStatus.type === 'error'
                          ? 'border-red-500/40 bg-red-500/10 text-red-300'
                          : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <span className="break-words">{graphStatus.message}</span>
                    {graphStatus.type === 'error' && (
                      <button
                        type="button"
                        onClick={handleUseLocalFallback}
                        className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-white/15"
                      >
                        Use Local Fallback
                      </button>
                    )}
                  </div>
                )}

                {/* Optional Custom Prompt + Generate / Regenerate Button */}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Optional prompt: e.g. 'Stripe webhook → OpenAI invoice check → IF error Slack else Xero'"
                    className="flex-1 rounded-xl border border-white/10 bg-obsidian-900 px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#4CD7F6] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateArchitecture}
                    disabled={generatingGraph}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(128,131,255,0.35)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {generatingGraph ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Generating...
                      </>
                    ) : graphEngine ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Regenerate with AI
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Generate Architecture with AI
                      </>
                    )}
                  </button>
                </div>

                {/* Live Interactive SVG Preview */}
                <div className="overflow-hidden rounded-xl border border-white/10">
                  <BranchedWorkflowDiagram
                    title={form.title || 'Preview'}
                    category={form.category || 'Automation'}
                    techStack={activeTags}
                    workflowGraph={form.workflowGraph}
                    interactive
                  />
                </div>

                {/* Collapsible Editable JSON Preview */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowJsonEditor((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#4CD7F6] transition-colors hover:text-[#ACEDFF]"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    {showJsonEditor ? 'Hide Editable Graph JSON' : 'Edit Graph JSON Manually'}
                  </button>

                  {showJsonEditor && (
                    <div className="mt-2 space-y-1.5">
                      <textarea
                        rows={9}
                        value={jsonDraft}
                        onChange={(e) => handleJsonDraftChange(e.target.value)}
                        spellCheck={false}
                        className="w-full rounded-xl border border-white/12 bg-[#070A12] p-3 font-mono text-[11px] leading-relaxed text-[#DFE2EF] focus:border-[#4CD7F6] focus:outline-none"
                      />
                      {jsonError ? (
                        <p className="font-mono text-[11px] text-red-400">{jsonError}</p>
                      ) : (
                        <p className="font-mono text-[10px] text-[#4EDEA3]">
                          ✓ Valid WorkflowGraph JSON — live preview updated
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Tech Stack Tags (also displayed as badges in modal) */}
                <div className="border-t border-white/[0.06] pt-3">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Tech Stack Tags (Shown as numbered stack chips &amp; used by AI generator)
                  </label>
                  <input
                    type="text"
                    value={techInput}
                    onChange={(e) => {
                      setTechInput(e.target.value);
                      setForm({ ...form, tech_stack: parseTechTags(e.target.value) });
                    }}
                    placeholder="ManyChat IG, WhatsApp API, n8n AI Classifier, Google Sheets CRM..."
                    className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TECH_PRESETS.map((tag) => {
                      const active = activeTags.some(
                        (t) => t.toLowerCase() === tag.toLowerCase(),
                      );
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTechPreset(tag)}
                          className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                            active
                              ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                              : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Full Results Breakdown */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Full Results Breakdown (One bullet per line) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={form.results_breakdown}
                  onChange={(e) => setForm({ ...form, results_breakdown: e.target.value })}
                  placeholder={'• +42% increase in booked consultations\n• Saved 18 hours/week in manual triage'}
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {/* Multi-Image Upload */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Screenshots &amp; Workflow Diagrams (First image is the Cover)
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-obsidian-950/70 px-4 py-6 text-center transition-colors hover:border-indigo-400/50 hover:bg-indigo-500/[0.04]">
                  {uploadingImages ? (
                    <div className="flex items-center gap-2 text-xs text-indigo-300">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading to {isSupabaseConfigured ? 'Supabase Storage (case-images)' : 'Local Storage'}...
                    </div>
                  ) : (
                    <>
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05] text-zinc-300">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <p className="mt-2 text-xs font-medium text-zinc-200">
                        Click to upload one or more images
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        PNG, JPG, WebP — saved to{' '}
                        <span className="font-mono">case-images</span> bucket
                      </p>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    disabled={uploadingImages}
                    onChange={handleImageFiles}
                    className="hidden"
                  />
                </label>

                {form.images.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {form.images.map((url, idx) => (
                      <div
                        key={`${url.slice(0, 32)}-${idx}`}
                        className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-obsidian-950"
                      >
                        <img
                          src={url}
                          alt={`Upload ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute top-2 left-2 rounded bg-indigo-500/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                            COVER
                          </span>
                        )}
                        <div className="absolute top-2 right-2 flex gap-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => setAsCover(idx)}
                              title="Set as cover image"
                              className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-amber-300 hover:bg-black"
                            >
                              <Star className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            title="Remove image"
                            className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-red-300 hover:bg-black"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-3 border-t border-white/[0.08] pt-5">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImages}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      {editingId ? 'Save Changes' : 'Publish Case Study'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
