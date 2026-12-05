import React, { useEffect, useState } from 'react';
import { Check, Edit3, ExternalLink, Film, Plus, Trash2, X } from 'lucide-react';
import type { LessonItem, VideoLink, VideoPlatform } from '../types';
import { detectVideoPlatform, parseVideoEmbed } from '../utils/videoEmbed';

interface VideoHubProps {
  lesson: LessonItem;
  onLessonUpdated: (updated: LessonItem) => void;
}

const PLATFORM_LABELS: Record<VideoPlatform, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  facebook: 'Facebook'
};

export const VideoHub: React.FC<VideoHubProps> = ({ lesson, onLessonUpdated }) => {
  const [editing, setEditing] = useState(false);
  const [draftVideos, setDraftVideos] = useState<VideoLink[]>(lesson.videos);
  const [activeVideoId, setActiveVideoId] = useState<string>(lesson.videos[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setDraftVideos(lesson.videos);
    setActiveVideoId(lesson.videos[0]?.id || '');
    setEditing(false);
    setErrorMsg('');
    setSuccessMsg('');
  }, [lesson.id, lesson.videos]);

  const activeVideo =
    lesson.videos.find((v) => v.id === activeVideoId) || lesson.videos[0] || null;

  const parsed = activeVideo ? parseVideoEmbed(activeVideo.url, activeVideo.platform) : null;

  const handleAddDraft = () => {
    const newVid: VideoLink = {
      id: `vid-${Date.now()}`,
      title: `វីដេអូពន្យល់ទី ${draftVideos.length + 1}`,
      url: '',
      platform: 'youtube',
      notes: ''
    };
    setDraftVideos((prev) => [...prev, newVid]);
  };

  const handleUpdateDraft = (id: string, patch: Partial<VideoLink>) => {
    setDraftVideos((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const next = { ...v, ...patch };
        if (patch.url !== undefined && patch.url.trim()) {
          next.platform = detectVideoPlatform(patch.url);
        }
        return next;
      })
    );
  };

  const handleRemoveDraft = (id: string) => {
    setDraftVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const handleSaveVideos = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    const cleaned = draftVideos.filter((v) => v.url.trim() !== '');

    for (const v of cleaned) {
      const check = parseVideoEmbed(v.url, v.platform);
      if (!check.valid) {
        setErrorMsg(
          `Link "${v.title || v.url}" មិនត្រឹមត្រូវទេ។ សូមប្រើ Link ពេញលេញពី YouTube, TikTok ឬ Facebook (https://...)`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/lessons/${encodeURIComponent(lesson.id)}/videos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videos: cleaned })
      });
      const data = (await res.json()) as { lesson?: LessonItem; error?: string };
      if (!res.ok || !data.lesson) {
        setErrorMsg(data.error || 'មិនអាចរក្សាទុក Link វីដេអូបានទេ។');
      } else {
        onLessonUpdated(data.lesson);
        setActiveVideoId(data.lesson.videos[0]?.id || '');
        setEditing(false);
        setSuccessMsg('បានរក្សាទុក Link វីដេអូដោយជោគជ័យ!');
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch {
      setErrorMsg('មានបញ្ហាតភ្ជាប់ទៅ Server។');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            ផ្ទាំងវីដេអូពន្យល់ (YouTube · TikTok · Facebook)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            គាំទ្រការបើកវីដេអូផ្ទាល់ និងអាចកែប្រែ ឬបន្ថែម Link ថ្មីបានគ្រប់ពេល
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (editing) {
              setDraftVideos(lesson.videos);
              setErrorMsg('');
            }
            setEditing((e) => !e);
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 dark:hover:border-sky-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {editing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
          <span>{editing ? 'បោះបង់ការកែប្រែ' : 'កែប្រែ / បន្ថែម Link វីដេអូ'}</span>
        </button>
      </div>

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {editing ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-4 sm:p-5 space-y-4">
          <div className="space-y-3">
            {draftVideos.length === 0 && (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
                មិនទាន់មាន Link វីដេអូទេ។ ចុចប៊ូតុង «បន្ថែម Link វីដេអូ» ខាងក្រោម។
              </p>
            )}
            {draftVideos.map((vid, idx) => (
              <div
                key={vid.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    វីដេអូទី {idx + 1} · {PLATFORM_LABELS[vid.platform]}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDraft(vid.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>លុប</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      ចំណងជើងវីដេអូ
                    </label>
                    <input
                      type="text"
                      value={vid.title}
                      onChange={(e) => handleUpdateDraft(vid.id, { title: e.target.value })}
                      placeholder="ឧ. វីដេអូពន្យល់ប្រភាគ"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      ប្រភព (Platform)
                    </label>
                    <select
                      value={vid.platform}
                      onChange={(e) =>
                        handleUpdateDraft(vid.id, { platform: e.target.value as VideoPlatform })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="youtube">YouTube</option>
                      <option value="tiktok">TikTok</option>
                      <option value="facebook">Facebook</option>
                    </select>
                  </div>
                  <div className="md:col-span-5">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Link វីដេអូ (YouTube / TikTok / Facebook)
                    </label>
                    <input
                      type="url"
                      value={vid.url}
                      onChange={(e) => handleUpdateDraft(vid.id, { url: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=... ឬ TikTok/Facebook link"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    កំណត់ចំណាំខ្លី (ស្រេចចិត្ត)
                  </label>
                  <input
                    type="text"
                    value={vid.notes || ''}
                    onChange={(e) => handleUpdateDraft(vid.id, { notes: e.target.value })}
                    placeholder="ចំណុចសំខាន់ក្នុងវីដេអូនេះ..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={handleAddDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>បន្ថែម Link វីដេអូ</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveVideos}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក Link វីដេអូ'}</span>
            </button>
          </div>
        </div>
      ) : lesson.videos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
          <Film className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            មេរៀននេះមិនទាន់មានវីដេអូពន្យល់នៅឡើយទេ។
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              handleAddDraft();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>បន្ថែមវីដេអូ YouTube / TikTok / Facebook</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Player Stage */}
          <div className="lg:col-span-8 space-y-3">
            {activeVideo && parsed && (
              <>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 overflow-hidden flex items-center justify-center">
                  {parsed.embedUrl ? (
                    parsed.aspect === '9:16' ? (
                      <div className="w-full max-w-[340px] mx-auto aspect-[9/16] bg-black">
                        <iframe
                          key={parsed.embedUrl}
                          src={parsed.embedUrl}
                          title={activeVideo.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="w-full aspect-video bg-black">
                        <iframe
                          key={parsed.embedUrl}
                          src={parsed.embedUrl}
                          title={activeVideo.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      </div>
                    )
                  ) : (
                    <div className="p-8 text-center text-slate-300 space-y-2">
                      <p className="text-sm">Link នេះត្រូវការបើកមើលផ្ទាល់លើកម្មវិធី {PLATFORM_LABELS[parsed.platform]}។</p>
                      <a
                        href={parsed.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <span>បើកវីដេអូលើ {PLATFORM_LABELS[parsed.platform]}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-start justify-between gap-3 px-1">
                  <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      {activeVideo.title}
                    </h4>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>{PLATFORM_LABELS[parsed.platform]}</span>
                      {activeVideo.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeVideo.notes}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <a
                    href={parsed.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>បើកក្នុងផ្ទាំងដើម</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </>
            )}
          </div>

          {/* Playlist Sidebar */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
              បញ្ជីវីដេអូ ({lesson.videos.length})
            </div>
            {lesson.videos.map((v, i) => {
              const isActive = activeVideo?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveVideoId(v.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                    isActive
                      ? 'border-blue-600 dark:border-sky-400 bg-blue-50/70 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      0{i + 1}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {PLATFORM_LABELS[v.platform]}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {v.title}
                  </div>
                  {v.notes && (
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {v.notes}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
