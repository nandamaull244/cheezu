'use client';

import React, { useEffect, useState } from 'react';
import {
  createCmsBackground,
  deleteCmsBackground,
  fetchCmsBackgrounds,
  type BackgroundOption,
} from '@/lib/api';
import { BACKGROUND_OPTIMAL, BUILT_IN_BACKGROUNDS } from '@/lib/background';

const MIN_SIDE = 1200;

export function AdminBackgroundsPanel({ notify }: { notify: (message: string) => void }) {
  const [items, setItems] = useState<BackgroundOption[]>([]);
  const [name, setName] = useState('');
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [sizeNote, setSizeNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchCmsBackgrounds().then(setItems);
  }, []);

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      notify('Format harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > BACKGROUND_OPTIMAL.maxMb * 1024 * 1024) {
      notify(`Ukuran file maksimal ${BACKGROUND_OPTIMAL.maxMb} MB. Kompres dulu.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const probe = new Image();
      probe.onload = () => {
        const ratio = probe.naturalWidth / probe.naturalHeight;
        setSizeNote(
          Math.min(probe.naturalWidth, probe.naturalHeight) < MIN_SIDE
            ? `Resolusi ${probe.naturalWidth}×${probe.naturalHeight} px terlalu kecil, hasil bisa pecah. Disarankan ${BACKGROUND_OPTIMAL.label}.`
            : ratio < 0.8 || ratio > 1.25
              ? `Rasio ${probe.naturalWidth}×${probe.naturalHeight} px akan terpotong di tengah. Disarankan ${BACKGROUND_OPTIMAL.label}.`
              : null
        );
        setDataUrl(reader.result as string);
      };
      probe.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dataUrl) {
      notify('Isi nama dan pilih file background.');
      return;
    }
    setSaving(true);
    try {
      const created = await createCmsBackground({ name: name.trim(), imageDataUrl: dataUrl });
      setItems((prev) => [created, ...prev]);
      setName('');
      setDataUrl(null);
      setSizeNote(null);
      notify('Background tersimpan.');
    } catch {
      notify('Gagal menyimpan background.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCmsBackground(id);
      setItems((prev) => prev.filter((b) => b.id !== id));
    } catch {
      notify('Gagal menghapus background.');
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
      <form
        onSubmit={handleSave}
        className="lg:col-span-5 bg-butter-white border-2 border-caramel-brown rounded-xl shadow-[0_6px_0_#E6D8C5] p-gutter-lg flex flex-col gap-gutter-md"
      >
        <h2 className="font-headline text-headline-md text-caramel-brown">Upload Background</h2>

        <div className="bg-warm-cream border-2 border-caramel-brown rounded-lg p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-md">
            Ukuran optimal: {BACKGROUND_OPTIMAL.label}
          </span>
          <ul className="font-body text-body-sm text-on-surface-variant list-disc pl-5">
            <li>Minimal {MIN_SIDE} px di sisi terpendek. JPG, PNG, atau WebP, maksimal {BACKGROUND_OPTIMAL.maxMb} MB.</li>
            <li>Gambar dipotong di tengah mengikuti bentuk slot, jadi jangan taruh detail penting di tepi.</li>
            <li>Orang berdiri di tengah-bawah (foto berdua: di sisi kiri dan kanan). Biarkan area itu polos.</li>
          </ul>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md">Nama Background</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Kafe Senja"
            className="px-4 py-2 rounded-lg bg-warm-cream border-2 border-caramel-brown font-body text-body-md"
          />
        </label>

        <label className="cursor-pointer min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-caramel-brown bg-surface-container hover:bg-primary-container font-label text-label-md">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            add_photo_alternate
          </span>
          <span>{dataUrl ? 'Ganti File Background' : 'Pilih file JPG / PNG / WebP'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>

        {dataUrl && (
          <div className="flex flex-col items-center gap-2 p-3 bg-warm-cream border-2 border-caramel-brown rounded-lg">
            <img src={dataUrl} alt="Pratinjau background" className="w-40 h-40 object-cover rounded" />
            {sizeNote && (
              <p role="status" className="font-body text-body-sm text-error text-center">
                {sizeNote}
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="cheezu-press min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-cheddar-yellow text-on-primary border-2 border-caramel-brown shadow-[0_4px_0_#4A3B32] font-label text-label-lg disabled:opacity-60"
        >
          {saving ? 'Mengupload...' : 'Simpan Background ke CMS'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-butter-white border-2 border-caramel-brown rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-caramel-brown">
          Katalog Background ({BUILT_IN_BACKGROUNDS.length + items.length})
        </h2>

        <div>
          <h3 className="font-title text-title-sm text-on-surface-variant mb-2">
            Dummy Bawaan ({BUILT_IN_BACKGROUNDS.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {BUILT_IN_BACKGROUNDS.map((bg) => (
              <div key={bg.id} className="bg-warm-cream border-2 border-caramel-brown rounded-lg p-2 flex flex-col items-center gap-1">
                <img src={bg.imageUrl} alt="" className="w-full aspect-square object-cover rounded" />
                <span className="font-label text-label-sm truncate max-w-full">{bg.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-title text-title-sm text-on-surface-variant mb-2">
            Upload dari CMS ({items.length})
          </h3>
          {items.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              Belum ada background tambahan. Upload yang pertama di panel kiri.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {items.map((bg) => (
                <div key={bg.id} className="relative bg-warm-cream border-2 border-caramel-brown rounded-lg p-2 flex flex-col items-center gap-1">
                  <img src={bg.imageUrl} alt="" className="w-full aspect-square object-cover rounded" />
                  <span className="font-label text-label-sm truncate max-w-full">{bg.name}</span>
                  <button
                    type="button"
                    onClick={() => void handleDelete(bg.id)}
                    aria-label={`Hapus ${bg.name}`}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-error text-on-error border border-caramel-brown text-xs flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
