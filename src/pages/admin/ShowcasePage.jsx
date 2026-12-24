import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import MediaLibraryModal from '../../components/ui/MediaLibraryModal';
import { getImageUrl } from '../../lib/utils';

// Admin: stories (homepage circles) and short videos (/videos feed)
const EMPTY = { kind: 'story', source: 'upload', title: '', caption: '', mediaType: 'image', mediaUrl: '', externalUrl: '', thumbnailUrl: '', product: '', isActive: true, order: 0, expiresAt: '' };

const ShowcasePage = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [picker, setPicker] = useState(null); // 'media' | 'thumbnail' | null
  const [saving, setSaving] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['admin-showcase'],
    queryFn: async () => (await api.get('/showcase/admin')).data.data || []
  });
  const { data: products = [] } = useQuery({
    queryKey: ['admin-showcase-products'],
    queryFn: async () => (await api.get('/products/admin/list', { params: { limit: 200 } })).data.data?.products || []
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-showcase'] });
    queryClient.invalidateQueries({ queryKey: ['showcase'] });
  };
  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const startEdit = (item) => {
    setEditingId(item._id);
    setForm({
      kind: item.kind,
      source: item.source || 'upload',
      externalUrl: item.externalUrl || '',
      title: item.title,
      caption: item.caption || '',
      mediaType: item.mediaType,
      mediaUrl: item.mediaUrl,
      thumbnailUrl: item.thumbnailUrl || '',
      product: item.product?._id || '',
      isActive: item.isActive,
      order: item.order || 0,
      expiresAt: item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 16) : ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const reset = () => { setForm(EMPTY); setEditingId(null); };

  const onPicked = (selected) => {
    const item = selected?.[0];
    if (!item) return;
    if (picker === 'media') {
      const isVideo = String(item.type || '').startsWith('video/');
      setForm(prev => ({ ...prev, mediaUrl: item.url, mediaType: isVideo ? 'video' : 'image' }));
    } else {
      setForm(prev => ({ ...prev, thumbnailUrl: item.url }));
    }
    setPicker(null);
  };

  const save = async (e) => {
    e.preventDefault();
    if (form.source === 'upload' && form.kind === 'video' && form.mediaType !== 'video') {
      toast.error('The video feed needs a video file');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, product: form.product || null, expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null };
      if (editingId) await api.put(`/showcase/${editingId}`, payload);
      else await api.post('/showcase', payload);
      toast.success(editingId ? 'Saved' : 'Added');
      reset();
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item) => {
    try { await api.put(`/showcase/${item._id}`, { isActive: !item.isActive }); refresh(); }
    catch (err) { toast.error(err.response?.data?.message || 'Could not update'); }
  };
  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"? The media file stays in the media library.`)) return;
    try { await api.delete(`/showcase/${item._id}`); toast.success('Deleted'); if (editingId === item._id) reset(); refresh(); }
    catch (err) { toast.error(err.response?.data?.message || 'Could not delete'); }
  };

  const input = 'w-full rounded-lg border border-admin-slate-300 dark:border-admin-slate-600 px-3 py-2 text-sm dark:bg-admin-slate-700 dark:text-admin-slate-100';
  const label = 'block text-sm font-medium text-admin-slate-700 dark:text-admin-slate-300 mb-1';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-admin-slate-900 dark:text-admin-slate-100">Stories &amp; Videos</h1>
        <p className="text-sm text-admin-slate-600 dark:text-admin-slate-400">
          Stories appear as circles on the homepage. Videos appear in the swipeable feed at /videos. Upload a file from the media library (videos up to 50 MB), or paste a link to a YouTube, TikTok, Instagram or Facebook video and it plays inside the store.
        </p>
      </div>

      <form onSubmit={save} className="bg-white dark:bg-admin-slate-800 rounded-xl p-6 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
        <h2 className="md:col-span-2 text-lg font-medium text-admin-slate-900 dark:text-admin-slate-100">{editingId ? 'Edit' : 'Add new'}</h2>
        <div>
          <label className={label} htmlFor="kind">Type</label>
          <select id="kind" className={input} value={form.kind} onChange={set('kind')}>
            <option value="story">Story (homepage)</option>
            <option value="video">Video (video feed)</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="title">Title</label>
          <input id="title" className={input} value={form.title} onChange={set('title')} maxLength={120} required />
        </div>
        <div className="md:col-span-2">
          <label className={label} htmlFor="caption">Caption (optional)</label>
          <textarea id="caption" className={input} rows={2} value={form.caption} onChange={set('caption')} maxLength={500} />
        </div>
        <div>
          <label className={label} htmlFor="source">Source</label>
          <select id="source" className={input} value={form.source} onChange={set('source')}>
            <option value="upload">Upload a file</option>
            <option value="external">Link from YouTube, TikTok, Instagram or Facebook</option>
          </select>
        </div>

        {form.source === 'external' ? (
          <div className="md:col-span-2">
            <label className={label} htmlFor="externalUrl">Video link</label>
            <input
              id="externalUrl"
              className={input}
              value={form.externalUrl}
              onChange={set('externalUrl')}
              placeholder="https://www.youtube.com/watch?v=..."
              required
            />
            <p className="text-xs text-admin-slate-500 mt-1">
              Paste the full link to one video. Short links (vm.tiktok.com, fb.watch) do not work &mdash;
              open the video and copy the address from the bar. YouTube covers are filled in
              automatically; TikTok, Instagram and Facebook need a cover image below.
            </p>
          </div>
        ) : (
        <div>
          <span className={label}>Image or video</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setPicker('media')} className="px-3 py-2 rounded-md bg-admin-slate-800 text-white text-sm">Choose file</button>
            {form.mediaUrl && (form.mediaType === 'video'
              ? <video src={getImageUrl(form.mediaUrl)} className="h-16 w-12 object-cover rounded" muted />
              : <img src={getImageUrl(form.mediaUrl)} alt="" className="h-16 w-16 object-cover rounded" />)}
          </div>
        </div>
        )}
        <div>
          <span className={label}>
            {form.source === 'external' ? 'Cover image' : 'Cover image (optional)'}
          </span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setPicker('thumbnail')} className="px-3 py-2 rounded-md bg-admin-slate-100 dark:bg-admin-slate-700 text-sm">Choose image</button>
            {form.thumbnailUrl && <img src={getImageUrl(form.thumbnailUrl)} alt="" className="h-16 w-16 object-cover rounded" />}
          </div>
        </div>
        <div>
          <label className={label} htmlFor="product">Linked product (optional)</label>
          <select id="product" className={input} value={form.product} onChange={set('product')}>
            <option value="">None</option>
            {products.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="order">Order</label>
            <input id="order" type="number" className={input} value={form.order} onChange={set('order')} />
          </div>
          <div>
            <label className={label} htmlFor="expiresAt">Hide after (optional)</label>
            <input id="expiresAt" type="datetime-local" className={input} value={form.expiresAt} onChange={set('expiresAt')} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-admin-slate-700 dark:text-admin-slate-300">
          <input type="checkbox" checked={form.isActive} onChange={set('isActive')} /> Show on the site
        </label>
        <div className="md:col-span-2 flex gap-3">
          <button type="submit" disabled={saving || !form.mediaUrl} className="px-4 py-2 rounded-md bg-admin-ucla-600 hover:bg-admin-ucla-700 disabled:opacity-50 text-white text-sm font-medium">
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add'}
          </button>
          {editingId && <button type="button" onClick={reset} className="px-4 py-2 rounded-md bg-admin-slate-100 dark:bg-admin-slate-700 text-sm">Cancel</button>}
        </div>
      </form>

      <div className="bg-white dark:bg-admin-slate-800 rounded-xl p-6 shadow-sm">
        {isLoading ? (
          <p className="text-sm text-admin-slate-500">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-admin-slate-500">Nothing added yet.</p>
        ) : (
          <ul className="divide-y divide-admin-slate-100 dark:divide-admin-slate-700">
            {items.map(item => (
              <li key={item._id} className="py-3 flex items-center gap-4">
                {item.mediaType === 'video'
                  ? <video src={getImageUrl(item.mediaUrl)} className="h-14 w-10 object-cover rounded" muted preload="metadata" />
                  : <img src={getImageUrl(item.thumbnailUrl || item.mediaUrl)} alt="" className="h-14 w-14 object-cover rounded" />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-admin-slate-900 dark:text-admin-slate-100 truncate">{item.title}</p>
                  <p className="text-xs text-admin-slate-500 dark:text-admin-slate-400">
                    {item.kind === 'story' ? 'Story' : 'Video'} · order {item.order}
                    {item.product ? ` · ${item.product.name}` : ''}
                    {item.expiresAt ? ` · hides ${new Date(item.expiresAt).toLocaleString()}` : ''}
                  </p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${item.isActive ? 'bg-green-100 text-green-800' : 'bg-admin-slate-200 text-admin-slate-700'}`}>
                  {item.isActive ? 'Shown' : 'Hidden'}
                </span>
                <button type="button" onClick={() => toggle(item)} className="text-sm text-admin-ucla-600 hover:underline">{item.isActive ? 'Hide' : 'Show'}</button>
                <button type="button" onClick={() => startEdit(item)} className="text-sm text-admin-ucla-600 hover:underline">Edit</button>
                <button type="button" onClick={() => remove(item)} className="text-sm text-red-600 hover:underline">Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <MediaLibraryModal isOpen={picker !== null} onClose={() => setPicker(null)} onSelect={onPicked} maxSelect={1} />
    </div>
  );
};

export default ShowcasePage;
