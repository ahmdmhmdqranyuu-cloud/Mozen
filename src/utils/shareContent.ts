export interface IslamicSharePayload {
  title: string;
  body?: string;
  arabicText?: string;
  mainText?: string;
  category?: string;
  categoryBadge?: string;
  source?: string;
  footer?: string;
  referenceText?: string;
  extraNote?: string;
  extraFooter?: string;
}

export interface CanvasShareTheme {
  id: string;
  name: string;
  subtitle: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accentColor: string;
  textColor: string;
  subTextColor: string;
  badgeBg: string;
  motif: 'dome' | 'kaaba' | 'star' | 'crescent' | 'lantern';
  isLight?: boolean;
}

const GALLERY_PERM_KEY = 'moazen_gallery_save_permission_v1';

function getNativeBridge(): { saveImageToGallery?: (dataUrl: string, fileName: string) => boolean } | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as {
    AndroidBridge?: { saveImageToGallery?: (dataUrl: string, fileName: string) => boolean };
    Android?: { saveImageToGallery?: (dataUrl: string, fileName: string) => boolean };
  };
  return w.AndroidBridge || w.Android;
}

export function hasAskedGalleryPermission(): boolean {
  try {
    return localStorage.getItem(GALLERY_PERM_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markGalleryPermissionAsked(): void {
  try {
    localStorage.setItem(GALLERY_PERM_KEY, 'true');
  } catch {
    // ignore
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to DataURL'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function showLongPressSaveModal(dataUrl: string, title: string): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('moazen-longpress-save-modal');
  if (existing) existing.remove();

  const safeDataUrl = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(dataUrl)
    ? dataUrl
    : '';
  if (!safeDataUrl) return;

  const overlay = document.createElement('div');
  overlay.id = 'moazen-longpress-save-modal';
  overlay.dir = 'rtl';
  overlay.className =
    'fixed inset-0 z-[150] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn select-none';

  const card = document.createElement('div');
  card.className =
    'bg-white rounded-3xl max-w-sm w-full p-4.5 text-center shadow-2xl border border-gray-100 space-y-3.5';

  const header = document.createElement('div');
  header.className = 'flex items-center justify-between pb-2 border-b border-gray-100';

  const heading = document.createElement('h4');
  heading.className = 'text-xs font-black text-[#104B40] font-cairo';
  heading.textContent = 'حفظ الصورة في المعرض';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'moazen-close-save-modal';
  closeBtn.type = 'button';
  closeBtn.className =
    'w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', () => {
    overlay.remove();
  });

  header.appendChild(heading);
  header.appendChild(closeBtn);

  const hint = document.createElement('p');
  hint.className = 'text-[11px] text-gray-600 font-bold';
  hint.appendChild(document.createTextNode('اضغط مطولاً على الصورة ثم اختر '));
  const strongHint = document.createElement('strong');
  strongHint.textContent = '«حفظ الصورة»';
  hint.appendChild(strongHint);
  hint.appendChild(document.createTextNode(' أو اضغط زر التنزيل أدناه:'));

  const imgBox = document.createElement('div');
  imgBox.className = 'p-1 bg-gray-50 rounded-2xl border border-gray-200 flex justify-center';

  const img = document.createElement('img');
  img.src = safeDataUrl;
  img.alt = title || 'البطاقة الإسلامية';
  img.className = 'max-h-64 rounded-xl shadow object-contain';
  imgBox.appendChild(img);

  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-2 pt-1';

  const downloadLink = document.createElement('a');
  downloadLink.href = safeDataUrl;
  downloadLink.download = 'moazen_image.png';
  downloadLink.className =
    'flex-1 py-2.5 px-3 bg-[#104B40] hover:bg-[#0B3D35] text-white rounded-xl text-xs font-bold transition-colors shadow-xs text-center';
  downloadLink.textContent = 'تنزيل وحفظ الآن 📥';
  actions.appendChild(downloadLink);

  card.appendChild(header);
  card.appendChild(hint);
  card.appendChild(imgBox);
  card.appendChild(actions);
  overlay.appendChild(card);

  document.body.appendChild(overlay);
}

export async function saveBlobToGallery(
  blob: Blob,
  fileName: string,
  title: string = 'البطاقة الإسلامية',
  existingDataUrl?: string
): Promise<{ success: boolean; method: string; message: string; messageAr: string }> {
  markGalleryPermissionAsked();
  const dataUrl = existingDataUrl || (await blobToDataUrl(blob));
  const normalizedName = fileName.endsWith('.png') ? fileName : `${fileName}.png`;

  const bridge = getNativeBridge();
  if (bridge?.saveImageToGallery) {
    try {
      if (bridge.saveImageToGallery(dataUrl, normalizedName) !== false) {
        const msg = `✓ تم حفظ «${title}» في معرض الصور بالهاتف بنجاح!`;
        return { success: true, method: 'native_bridge', message: msg, messageAr: msg };
      }
    } catch {
      // fallback
    }
  }

  if (typeof window !== 'undefined') {
    const webkitSave = (
      window as unknown as {
        webkit?: { messageHandlers?: { saveToPhotos?: { postMessage: (d: unknown) => void } } };
      }
    ).webkit?.messageHandlers?.saveToPhotos;
    if (webkitSave) {
      try {
        webkitSave.postMessage({ dataUrl, fileName: normalizedName, title });
        const msg = `✓ تم حفظ «${title}» في ألبوم الصور (Photos) بنجاح!`;
        return { success: true, method: 'native_bridge', message: msg, messageAr: msg };
      } catch {
        // fallback
      }
    }
  }

  const file = new File([blob], normalizedName, { type: 'image/png' });
  if (
    typeof navigator !== 'undefined' &&
    navigator.share &&
    navigator.canShare &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title,
        text: `${title}\n🕌 عبر تطبيق المؤذن الإسلامي`,
        files: [file],
      });
      const msg = `✓ تم فتح نافذة الحفظ والمشاركة لـ «${title}» بنجاح!`;
      return { success: true, method: 'web_share_files', message: msg, messageAr: msg };
    } catch {
      // fallback to download
    }
  }

  try {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = normalizedName;
    a.setAttribute('target', '_blank');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    const msg = `✓ تم تنزيل وحفظ «${title}» في معرض الهاتف بنجاح!`;
    return { success: true, method: 'download_gallery', message: msg, messageAr: msg };
  } catch {
    showLongPressSaveModal(dataUrl, title);
    const msg = `✓ تم تجهيز «${title}» للحفظ بالمعرض!`;
    return { success: true, method: 'preview_modal', message: msg, messageAr: msg };
  }
}

export const CANVAS_SHARE_THEMES: CanvasShareTheme[] = [
  {
    id: 'emerald_gold',
    name: 'الزمرد النبوي المذهب',
    subtitle: 'خلفية القبة الخضراء والزخارف الذهبية',
    bgStart: '#06261E',
    bgMid: '#0F4438',
    bgEnd: '#041914',
    accentColor: '#F5C542',
    textColor: '#FFFBEB',
    subTextColor: '#FDE68A',
    badgeBg: 'rgba(245, 197, 66, 0.16)',
    motif: 'dome',
  },
  {
    id: 'kaaba_night',
    name: 'كسوة الكعبة المشرفة',
    subtitle: 'أسود ملكي فاخر بطراز الحزام الذهبي',
    bgStart: '#0B0C0E',
    bgMid: '#17191C',
    bgEnd: '#070809',
    accentColor: '#D4AF37',
    textColor: '#FFFFFF',
    subTextColor: '#FCD34D',
    badgeBg: 'rgba(212, 175, 55, 0.18)',
    motif: 'kaaba',
  },
  {
    id: 'madinah_cream',
    name: 'الرقاع الكريمي الفاخر',
    subtitle: 'خلفية ورق المصحف الكريمي الدافئ',
    bgStart: '#FAF6EE',
    bgMid: '#F3EBD9',
    bgEnd: '#EAE0C8',
    accentColor: '#104B40',
    textColor: '#172A28',
    subTextColor: '#8A6214',
    badgeBg: 'rgba(16, 75, 64, 0.10)',
    motif: 'star',
    isLight: true,
  },
  {
    id: 'aqsa_sapphire',
    name: 'ليالي القدس والياقوت',
    subtitle: 'أزرق ليلي ملكي مع هلال ونجوم ذهبية',
    bgStart: '#0B1528',
    bgMid: '#16294C',
    bgEnd: '#070E1B',
    accentColor: '#FBBF24',
    textColor: '#F8FAFC',
    subTextColor: '#FDE68A',
    badgeBg: 'rgba(251, 191, 36, 0.16)',
    motif: 'crescent',
  },
  {
    id: 'sunset_mosque',
    name: 'شفق المساجد والمشكاة',
    subtitle: 'عنابي دافئ بطراز المشكاة والفوانيس الإسلامية',
    bgStart: '#2A1015',
    bgMid: '#4A1C24',
    bgEnd: '#19080B',
    accentColor: '#F59E0B',
    textColor: '#FFFBEB',
    subTextColor: '#FDE68A',
    badgeBg: 'rgba(245, 158, 11, 0.16)',
    motif: 'lantern',
  },
];

export function formatIslamicShareText(payload: IslamicSharePayload): string {
  const lines: string[] = [];
  const badge = payload.category || payload.categoryBadge;
  const textBody = payload.arabicText || payload.body || payload.mainText || '';
  const note = payload.extraNote || payload.extraFooter;
  const source = payload.source || payload.footer || payload.referenceText;

  if (badge) {
    lines.push(`✦ ${badge} • ${payload.title} ✦`);
  } else {
    lines.push(`✦ ${payload.title} ✦`);
  }
  lines.push('');
  lines.push(textBody.trim());
  lines.push('');
  if (note) {
    lines.push(`💡 ${note.trim()}`);
    lines.push('');
  }
  if (source) {
    lines.push(`📚 المصدر: ${source.trim()}`);
  }
  lines.push('🕌 عبر تطبيق المؤذن الإسلامي');
  return lines.join('\n');
}

export async function shareIslamicText(
  payload: IslamicSharePayload
): Promise<'shared' | 'copied' | 'cancelled'> {
  const formatted = formatIslamicShareText(payload);
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: payload.title, text: formatted });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(formatted);
      return 'copied';
    } catch {
      // fallback
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = formatted;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return 'copied';
  } catch {
    return 'cancelled';
  }
}

export function renderIslamicCardCanvas(
  payload: IslamicSharePayload,
  themeId: string = 'emerald_gold'
): HTMLCanvasElement | null {
  const theme = CANVAS_SHARE_THEMES.find((t) => t.id === themeId) || CANVAS_SHARE_THEMES[0];
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(0.5, theme.bgMid);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.save();
  ctx.strokeStyle = theme.isLight ? 'rgba(16, 75, 64, 0.06)' : 'rgba(245, 197, 66, 0.06)';
  ctx.lineWidth = 2;
  for (let x = 90; x < 1080; x += 180) {
    for (let y = 90; y < 1350; y += 180) {
      ctx.beginPath();
      ctx.arc(x, y, 52, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  const glow = ctx.createRadialGradient(540, 620, 40, 540, 620, 620);
  glow.addColorStop(0, theme.isLight ? 'rgba(197, 160, 89, 0.18)' : 'rgba(212, 175, 55, 0.16)');
  glow.addColorStop(1, 'rgba(212, 175, 55, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = theme.isLight ? 'rgba(16, 75, 64, 0.55)' : 'rgba(212, 175, 55, 0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(48, 48, 984, 1254, 36);
  ctx.stroke();

  ctx.strokeStyle = theme.isLight ? 'rgba(197, 160, 89, 0.45)' : 'rgba(212, 175, 55, 0.30)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(66, 66, 948, 1218, 28);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = theme.accentColor;
  ctx.strokeStyle = theme.accentColor;
  ctx.lineWidth = 3;
  if (theme.motif === 'crescent') {
    ctx.beginPath();
    ctx.arc(540, 110, 22, 0.3, Math.PI * 1.7);
    ctx.stroke();
  } else if (theme.motif === 'kaaba') {
    ctx.fillRect(522, 92, 36, 36);
    ctx.strokeStyle = '#FFD700';
    ctx.strokeRect(522, 100, 36, 8);
  } else if (theme.motif === 'dome') {
    ctx.beginPath();
    ctx.arc(540, 120, 24, Math.PI, 0);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(540, 110, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = theme.badgeBg;
  ctx.strokeStyle = theme.accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(300, 145, 480, 62, 31);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.subTextColor;
  ctx.font = 'bold 28px "Cairo", "Amiri", sans-serif';
  const badgeText = payload.category || payload.categoryBadge || 'درر نبوية وأدعية';
  ctx.fillText(badgeText, 540, 186, 440);

  ctx.fillStyle = theme.textColor;
  ctx.font = 'bold 38px "Amiri", "Cairo", serif';
  ctx.fillText(payload.title, 540, 275, 860);

  ctx.strokeStyle = theme.accentColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(260, 315);
  ctx.lineTo(820, 315);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const words = (payload.arabicText || payload.body || payload.mainText || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ');
  const lines: string[] = [];
  let line = '';
  const maxCharsPerLine = words.length > 45 ? 42 : 34;
  for (const w of words) {
    if ((`${line} ${w}`).trim().length > maxCharsPerLine && line.length > 0) {
      lines.push(line.trim());
      line = w;
    } else {
      line = (`${line} ${w}`).trim();
    }
  }
  if (line.trim()) lines.push(line.trim());

  const visibleLines = lines.slice(0, 11);
  if (lines.length > 11) {
    visibleLines[10] += '...';
  }

  const fontSize = visibleLines.length > 7 ? 38 : 45;
  const lineHeight = visibleLines.length > 7 ? 65 : 78;
  const totalHeight = visibleLines.length * lineHeight;
  let y = Math.max(405, 690 - totalHeight / 2);

  ctx.fillStyle = theme.textColor;
  ctx.font = `bold ${fontSize}px "Amiri", "Cairo", serif`;
  for (const l of visibleLines) {
    ctx.fillText(l, 540, y, 860);
    y += lineHeight;
  }

  const sourceText = payload.source || payload.footer || payload.referenceText || payload.extraFooter;
  if (sourceText) {
    ctx.fillStyle = theme.subTextColor;
    ctx.font = 'bold 27px "Cairo", sans-serif';
    ctx.fillText(`المصدر: ${sourceText}`, 540, 1140, 840);
  }

  ctx.fillStyle = theme.isLight ? 'rgba(23, 42, 40, 0.70)' : 'rgba(255, 255, 255, 0.72)';
  ctx.font = 'bold 24px "Cairo", sans-serif';
  ctx.fillText('✦ تطبيق المؤذن الإسلامي • مواقيت الصلاة والأذكار والقرآن الكريم ✦', 540, 1230, 860);

  return canvas;
}

export async function exportCanvasCardWithTheme(
  payload: IslamicSharePayload,
  mode: 'share' | 'download',
  themeId: string
): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const canvas = renderIslamicCardCanvas(payload, themeId);
      if (!canvas) {
        resolve(false);
        return;
      }
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            resolve(false);
            return;
          }
          const fileName = `moazen_card_${themeId}_${Date.now()}.png`;
          const file = new File([blob], fileName, { type: 'image/png' });
          if (
            mode === 'share' &&
            typeof navigator !== 'undefined' &&
            navigator.share &&
            navigator.canShare &&
            navigator.canShare({ files: [file] })
          ) {
            try {
              await navigator.share({
                title: payload.title,
                text: formatIslamicShareText(payload),
                files: [file],
              });
              resolve(true);
              return;
            } catch {
              // fallback
            }
          }

          const res = await saveBlobToGallery(blob, fileName, payload.title, dataUrl);
          if (typeof window !== 'undefined') {
            const toast = document.createElement('div');
            toast.className =
              'fixed top-5 left-1/2 -translate-x-1/2 z-[200] bg-[#104B40] text-white text-xs font-bold py-2 px-4 rounded-full shadow-lg border border-amber-300/40 animate-fadeIn';
            toast.textContent = res.messageAr || '✓ تم حفظ البطاقة بنجاح!';
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3200);
          }
          resolve(true);
        },
        'image/png',
        0.95
      );
    } catch (err) {
      console.warn('exportCanvasCardWithTheme error:', err);
      shareIslamicText(payload);
      resolve(false);
    }
  });
}

function openCardThemePickerModal(payload: IslamicSharePayload): Promise<boolean> {
  return new Promise((resolve) => {
    let selectedThemeId = 'emerald_gold';
    const overlay = document.createElement('div');
    overlay.dir = 'rtl';
    overlay.className =
      'fixed inset-0 z-[120] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn select-none';

    const renderModal = () => {
      const canvas = renderIslamicCardCanvas(payload, selectedThemeId);
      const rawPreviewUrl = canvas ? canvas.toDataURL('image/png', 0.85) : '';
      const safePreviewUrl = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawPreviewUrl)
        ? rawPreviewUrl
        : '';

      const dialog = document.createElement('div');
      dialog.className =
        'bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-gray-100 flex flex-col max-h-[92dvh]';

      const header = document.createElement('div');
      header.className = 'px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0';

      const titleGroup = document.createElement('div');
      const heading = document.createElement('h3');
      heading.className = 'text-sm font-black text-[#172A28] font-cairo';
      heading.textContent = 'مشاركة كبطاقة إسلامية (5 خلفيات بدون إنترنت)';
      const subtitle = document.createElement('p');
      subtitle.className = 'text-[10.5px] text-gray-500';
      subtitle.textContent = 'اختر إحدى الخلفيات الخمس الجاهزة ثم شاركها أو احفظها في المعرض';
      titleGroup.append(heading, subtitle);

      const closeBtn = document.createElement('button');
      closeBtn.id = 'moazen-share-close';
      closeBtn.type = 'button';
      closeBtn.className =
        'w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 font-bold cursor-pointer';
      closeBtn.textContent = '✕';
      closeBtn.addEventListener('click', () => {
        if (document.body.contains(overlay)) document.body.removeChild(overlay);
        resolve(false);
      });
      header.append(titleGroup, closeBtn);

      const previewPane = document.createElement('div');
      previewPane.className = 'p-3 bg-[#F7F6F2] flex-1 overflow-y-auto flex flex-col items-center justify-center';
      if (safePreviewUrl) {
        const previewImg = document.createElement('img');
        previewImg.src = safePreviewUrl;
        previewImg.alt = 'معاينة البطاقة';
        previewImg.className = 'max-h-[44dvh] w-auto rounded-2xl shadow-lg border border-gray-200 object-contain';
        previewPane.appendChild(previewImg);
      }

      const controlsPane = document.createElement('div');
      controlsPane.className = 'p-3.5 bg-white border-t border-gray-100 space-y-3 shrink-0';

      const themesSection = document.createElement('div');
      const themesLabel = document.createElement('span');
      themesLabel.className = 'text-[11px] font-bold text-[#172A28] block mb-1.5';
      themesLabel.textContent = 'اختر الخلفية الإسلامية (تعمل 100% دون إنترنت):';

      const themesGrid = document.createElement('div');
      themesGrid.className = 'grid grid-cols-5 gap-1.5';
      CANVAS_SHARE_THEMES.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-theme-id', t.id);
        btn.className = `theme-pick-btn p-1.5 rounded-xl border-2 text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
          t.id === selectedThemeId
            ? 'border-[#C5A059] bg-amber-50/70 scale-[1.02]'
            : 'border-gray-200 bg-white hover:bg-gray-50'
        }`;

        const swatch = document.createElement('span');
        swatch.className = 'w-6 h-6 rounded-full border border-black/15 block shadow-2xs';
        swatch.style.background = `linear-gradient(135deg, ${t.bgStart}, ${t.bgMid})`;

        const label = document.createElement('span');
        label.className = 'text-[9px] font-bold text-[#172A28] leading-tight line-clamp-1';
        label.textContent = `${idx + 1}. ${t.name.split(' ')[0]}`;

        btn.append(swatch, label);
        btn.addEventListener('click', () => {
          selectedThemeId = t.id;
          renderModal();
        });
        themesGrid.appendChild(btn);
      });
      themesSection.append(themesLabel, themesGrid);

      const actionRow = document.createElement('div');
      actionRow.className = 'grid grid-cols-3 gap-2 pt-1';

      const shareImgBtn = document.createElement('button');
      shareImgBtn.id = 'moazen-share-img-btn';
      shareImgBtn.type = 'button';
      shareImgBtn.className =
        'py-2.5 px-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white font-bold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer';
      const shareImgLabel = document.createElement('span');
      shareImgLabel.textContent = '📤 مشاركة البطاقة';
      shareImgBtn.appendChild(shareImgLabel);
      shareImgBtn.addEventListener('click', async () => {
        await exportCanvasCardWithTheme(payload, 'share', selectedThemeId);
        if (document.body.contains(overlay)) document.body.removeChild(overlay);
        resolve(true);
      });

      const saveGalleryBtn = document.createElement('button');
      saveGalleryBtn.id = 'moazen-save-gallery-btn';
      saveGalleryBtn.type = 'button';
      saveGalleryBtn.className =
        'py-2.5 px-2 rounded-xl bg-[#C5A059] hover:bg-[#B08D46] text-white font-bold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer';
      const saveGalleryLabel = document.createElement('span');
      saveGalleryLabel.textContent = '📥 حفظ بالمعرض';
      saveGalleryBtn.appendChild(saveGalleryLabel);
      saveGalleryBtn.addEventListener('click', async () => {
        await exportCanvasCardWithTheme(payload, 'download', selectedThemeId);
        if (document.body.contains(overlay)) document.body.removeChild(overlay);
        resolve(true);
      });

      const shareTxtBtn = document.createElement('button');
      shareTxtBtn.id = 'moazen-share-txt-btn';
      shareTxtBtn.type = 'button';
      shareTxtBtn.className =
        'py-2.5 px-2 rounded-xl bg-[#F7F6F2] hover:bg-gray-200 text-[#172A28] font-bold text-xs flex items-center justify-center gap-1 border border-gray-200 cursor-pointer';
      const shareTxtLabel = document.createElement('span');
      shareTxtLabel.textContent = '📝 مشاركة كنص';
      shareTxtBtn.appendChild(shareTxtLabel);
      shareTxtBtn.addEventListener('click', async () => {
        await shareIslamicText(payload);
        if (document.body.contains(overlay)) document.body.removeChild(overlay);
        resolve(true);
      });

      actionRow.append(shareImgBtn, saveGalleryBtn, shareTxtBtn);
      controlsPane.append(themesSection, actionRow);
      dialog.append(header, previewPane, controlsPane);
      overlay.replaceChildren(dialog);
    };

    renderModal();
    document.body.appendChild(overlay);
  });
}

export async function shareOrDownloadAsImageCard(
  payload: IslamicSharePayload,
  mode: 'picker' | 'share' | 'download' = 'picker',
  themeId: string = 'emerald_gold'
): Promise<boolean> {
  if (mode === 'picker' && typeof document !== 'undefined') {
    return openCardThemePickerModal(payload);
  }
  return exportCanvasCardWithTheme(payload, mode === 'download' ? 'download' : 'share', themeId);
}
