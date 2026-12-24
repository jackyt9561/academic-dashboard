export interface PdfExportOptions {
  title: string;
  subtitle: string;
  viewLabel: string;
  fileName: string;
}

const WARM_PAPER_BG = '#FAF9F6';
const PRIMARY_INK = '#1E1D1A';

/**
 * Explicit light-palette CSS custom properties applied to the staging container
 * so warm-paper light mode always wins even when `<html data-theme="dark">` is active.
 */
const LIGHT_THEME_VARIABLES: ReadonlyArray<readonly [string, string]> = [
  ['--bg-canvas', '#faf9f6'],
  ['--bg-sidebar', '#f3f1ec'],
  ['--bg-surface', '#ffffff'],
  ['--bg-subtle', '#f5f3ee'],
  ['--bg-hover', '#ece9e2'],
  ['--bg-active', '#e4e0d7'],
  ['--border-subtle', '#e7e4dd'],
  ['--border-strong', '#d5d0c6'],
  ['--text-primary', '#1e1d1a'],
  ['--text-secondary', '#5e5b54'],
  ['--text-muted', '#8c887f'],
  ['--accent-primary', '#275d4c'],
  ['--accent-primary-hover', '#1e493b'],
  ['--accent-primary-soft', '#e6f0ec'],
  ['--accent-ink', '#ffffff'],
  ['--danger-bg', '#fbeae7'],
  ['--danger-text', '#a13524'],
  ['--warning-bg', '#fbf2de'],
  ['--warning-text', '#8c5d0b'],
  ['--success-bg', '#e5f2ea'],
  ['--success-text', '#1f6840'],
  ['--info-bg', '#e7eff6'],
  ['--info-text', '#23557d'],
  ['--tag-sage-bg', '#e7f0ea'],
  ['--tag-sage-text', '#23593a'],
  ['--tag-amber-bg', '#f9eed9'],
  ['--tag-amber-text', '#82540d'],
  ['--tag-slate-bg', '#e8edf2'],
  ['--tag-slate-text', '#2f4b66'],
  ['--tag-terracotta-bg', '#f8e8e3'],
  ['--tag-terracotta-text', '#8e3924'],
  ['--tag-teal-bg', '#e3f1f1'],
  ['--tag-teal-text', '#1d5d61'],
  ['--tag-ochre-bg', '#f4eee1'],
  ['--tag-ochre-text', '#6c5322'],
  ['--shadow-xs', '0 1px 2px rgba(24, 23, 20, 0.04)'],
  ['--shadow-sm', '0 2px 8px rgba(24, 23, 20, 0.06)'],
  ['--shadow-lg', '0 18px 42px rgba(24, 23, 20, 0.14)'],
];

function formatExportTimestamp(date: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function createOpenBookBadge(): HTMLElement {
  const badge = document.createElement('div');
  Object.assign(badge.style, {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: '#B5C99A',
    color: '#223018',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: '0',
    boxShadow: 'inset 0 0 0 1px rgba(34, 48, 24, 0.12)',
  });

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('xmlns', svgNs);
  svg.setAttribute('width', '17');
  svg.setAttribute('height', '17');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', '#223018');
  svg.setAttribute('stroke-width', '2.1');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const spine = document.createElementNS(svgNs, 'path');
  spine.setAttribute('d', 'M12 7v14');

  const pages = document.createElementNS(svgNs, 'path');
  pages.setAttribute(
    'd',
    'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  );

  svg.appendChild(spine);
  svg.appendChild(pages);
  badge.appendChild(svg);
  return badge;
}

function createReferenceBanner(options: PdfExportOptions, timestamp: string): HTMLElement {
  const banner = document.createElement('header');
  Object.assign(banner.style, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '20px',
    paddingBottom: '18px',
    marginBottom: '22px',
    borderBottom: '1.5px solid #D5D0C6',
  });

  const leftGroup = document.createElement('div');
  Object.assign(leftGroup.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    minWidth: '0',
  });

  leftGroup.appendChild(createOpenBookBadge());

  const titleStack = document.createElement('div');
  Object.assign(titleStack.style, {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    minWidth: '0',
  });

  const titleRow = document.createElement('div');
  Object.assign(titleRow.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
  });

  const titleEl = document.createElement('div');
  titleEl.textContent = options.title;
  Object.assign(titleEl.style, {
    fontFamily: "var(--font-serif, 'Newsreader', Georgia, serif)",
    fontSize: '22px',
    fontWeight: '600',
    letterSpacing: '-0.02em',
    lineHeight: '1.2',
    color: PRIMARY_INK,
  });

  const viewPill = document.createElement('span');
  viewPill.textContent = options.viewLabel;
  Object.assign(viewPill.style, {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '2px 10px',
    borderRadius: '999px',
    backgroundColor: '#E6F0EC',
    border: '1px solid #C6DDD4',
    color: '#275D4C',
    fontSize: '11.5px',
    fontWeight: '600',
    lineHeight: '1.4',
    whiteSpace: 'nowrap',
  });

  titleRow.appendChild(titleEl);
  titleRow.appendChild(viewPill);

  const subtitleEl = document.createElement('div');
  subtitleEl.textContent = options.subtitle;
  Object.assign(subtitleEl.style, {
    fontSize: '13px',
    color: '#5E5B54',
    lineHeight: '1.4',
  });

  titleStack.appendChild(titleRow);
  titleStack.appendChild(subtitleEl);
  leftGroup.appendChild(titleStack);

  const rightGroup = document.createElement('div');
  Object.assign(rightGroup.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '3px',
    textAlign: 'right',
    flexShrink: '0',
  });

  const refLabel = document.createElement('div');
  refLabel.textContent = 'PDF Reference';
  Object.assign(refLabel.style, {
    fontSize: '11px',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
    color: '#275D4C',
  });

  const dateEl = document.createElement('div');
  dateEl.textContent = timestamp;
  Object.assign(dateEl.style, {
    fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)",
    fontSize: '11.5px',
    color: '#8C887F',
  });

  rightGroup.appendChild(refLabel);
  rightGroup.appendChild(dateEl);

  banner.appendChild(leftGroup);
  banner.appendChild(rightGroup);
  return banner;
}

function syncFormControlStates(sourceRoot: HTMLElement, clonedRoot: HTMLElement): void {
  const sourceInputs = sourceRoot.querySelectorAll('input');
  const clonedInputs = clonedRoot.querySelectorAll('input');
  const inputCount = Math.min(sourceInputs.length, clonedInputs.length);
  for (let i = 0; i < inputCount; i += 1) {
    const src = sourceInputs[i];
    const dst = clonedInputs[i];
    dst.value = src.value;
    dst.setAttribute('value', src.value);
    dst.checked = src.checked;
    if (src.checked) {
      dst.setAttribute('checked', '');
    } else {
      dst.removeAttribute('checked');
    }
  }

  const sourceSelects = sourceRoot.querySelectorAll('select');
  const clonedSelects = clonedRoot.querySelectorAll('select');
  const selectCount = Math.min(sourceSelects.length, clonedSelects.length);
  for (let i = 0; i < selectCount; i += 1) {
    const src = sourceSelects[i];
    const dst = clonedSelects[i];
    dst.selectedIndex = src.selectedIndex;
    dst.value = src.value;

    const optionCount = Math.min(src.options.length, dst.options.length);
    for (let j = 0; j < optionCount; j += 1) {
      const isSelected = src.options[j].selected;
      dst.options[j].selected = isSelected;
      if (isSelected) {
        dst.options[j].setAttribute('selected', '');
      } else {
        dst.options[j].removeAttribute('selected');
      }
    }
  }

  const sourceTextareas = sourceRoot.querySelectorAll('textarea');
  const clonedTextareas = clonedRoot.querySelectorAll('textarea');
  const textareaCount = Math.min(sourceTextareas.length, clonedTextareas.length);
  for (let i = 0; i < textareaCount; i += 1) {
    const src = sourceTextareas[i];
    const dst = clonedTextareas[i];
    dst.value = src.value;
    dst.textContent = src.value;
  }

  const sourceCanvases = sourceRoot.querySelectorAll('canvas');
  const clonedCanvases = clonedRoot.querySelectorAll('canvas');
  const canvasCount = Math.min(sourceCanvases.length, clonedCanvases.length);
  for (let i = 0; i < canvasCount; i += 1) {
    const src = sourceCanvases[i];
    const dst = clonedCanvases[i];
    if (src.width > 0 && src.height > 0) {
      dst.width = src.width;
      dst.height = src.height;
      const ctx = dst.getContext('2d');
      ctx?.drawImage(src, 0, 0);
    }
  }
}

function prepareClonedContent(sourceElement: HTMLElement): HTMLElement {
  const clone = sourceElement.cloneNode(true) as HTMLElement;

  // Sync live form values BEFORE removing nodes so indices align 1-to-1
  syncFormControlStates(sourceElement, clone);

  // Normalize root container box metrics inside our 1200px staging frame
  Object.assign(clone.style, {
    width: '100%',
    maxWidth: 'none',
    margin: '0',
    padding: '0',
    overflow: 'visible',
  });

  // Remove interactive-only PDF exclusions and duplicate top page header
  const hiddenTargets = clone.querySelectorAll('[data-pdf-hide="true"], .page-header');
  for (const node of hiddenTargets) {
    node.remove();
  }

  // Expand horizontal scroll wrappers so tables, timetables, and boards are never clipped
  const scrollContainers = clone.querySelectorAll<HTMLElement>(
    '.table-scroll, .timetable-wrapper, .kanban-board, .db-container',
  );
  for (const container of scrollContainers) {
    container.style.overflow = 'visible';
    container.style.overflowX = 'visible';
    container.style.overflowY = 'visible';
  }

  // Fit 5-column Kanban cleanly inside the 1136px printable inner width without right-edge overflow
  const kanbanBoards = clone.querySelectorAll<HTMLElement>('.kanban-board');
  for (const board of kanbanBoards) {
    board.style.gridTemplateColumns = 'repeat(5, minmax(0, 1fr))';
  }

  return clone;
}

function waitForNextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

export async function exportWholePageToPdf(
  sourceElement: HTMLElement,
  options: PdfExportOptions,
): Promise<void> {
  if (!sourceElement) {
    throw new Error('Cannot export PDF: page container is not available.');
  }

  const [{ domToCanvas }, { jsPDF }] = await Promise.all([
    import('modern-screenshot'),
    import('jspdf'),
  ]);

  const offscreenHost = document.createElement('div');
  offscreenHost.setAttribute('aria-hidden', 'true');
  offscreenHost.style.cssText = [
    'position: fixed',
    'left: -12000px',
    'top: 0',
    'width: 1200px',
    'z-index: -1',
    'pointer-events: none',
    'overflow: visible',
  ].join('; ');

  const captureTarget = document.createElement('div');
  captureTarget.setAttribute('data-theme', 'light');
  captureTarget.style.cssText = [
    'position: static',
    'width: 1200px',
    'padding: 28px 32px',
    `background: ${WARM_PAPER_BG}`,
    `color: ${PRIMARY_INK}`,
    'box-sizing: border-box',
  ].join('; ');

  for (const [prop, value] of LIGHT_THEME_VARIABLES) {
    captureTarget.style.setProperty(prop, value);
  }

  const timestamp = formatExportTimestamp(new Date());
  const banner = createReferenceBanner(options, timestamp);
  const clonedContent = prepareClonedContent(sourceElement);

  captureTarget.appendChild(banner);
  captureTarget.appendChild(clonedContent);
  offscreenHost.appendChild(captureTarget);
  document.body.appendChild(offscreenHost);

  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 400)),
      ]);
    }
    await waitForNextFrame();

    const fullCanvas = await domToCanvas(captureTarget, {
      scale: 2,
      backgroundColor: WARM_PAPER_BG,
      font: false,
      timeout: 4000,
    });

    const fullWidthPx = fullCanvas.width;
    const fullHeightPx = fullCanvas.height;

    if (fullWidthPx <= 0 || fullHeightPx <= 0) {
      throw new Error('Failed to capture page layout for PDF export.');
    }

    const pdf = new jsPDF({
      orientation: 'p',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    pdf.setProperties({
      title: `${options.title} — ${options.viewLabel}`,
      subject: options.subtitle,
      creator: 'StudyDesk Academic Dashboard',
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginTopMm = 10;
    const marginSideMm = 10;
    const marginBottomMm = 12;

    const contentWidthMm = pageWidthMm - marginSideMm * 2;
    const contentHeightMm = pageHeightMm - marginTopMm - marginBottomMm;

    const pxPerMm = fullWidthPx / contentWidthMm;
    const maxSliceHeightPx = Math.max(1, Math.floor(contentHeightMm * pxPerMm));

    const slices: Array<{ offsetY: number; heightPx: number }> = [];
    let currentOffsetY = 0;
    while (currentOffsetY < fullHeightPx) {
      const remainingPx = fullHeightPx - currentOffsetY;
      // Avoid emitting an extra trailing page for a <= 2px subpixel rounding sliver
      if (remainingPx <= 2 && slices.length > 0) {
        break;
      }
      const heightPx = Math.min(maxSliceHeightPx, remainingPx);
      slices.push({ offsetY: currentOffsetY, heightPx });
      currentOffsetY += heightPx;
    }

    if (slices.length === 0) {
      slices.push({ offsetY: 0, heightPx: fullHeightPx });
    }

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = fullWidthPx;
    const sliceCtx = sliceCanvas.getContext('2d');
    if (!sliceCtx) {
      throw new Error('Unable to initialize 2D canvas context for PDF pagination.');
    }

    const totalPages = slices.length;
    const footerLeftText = `${options.title} — ${options.viewLabel}`;
    const footerRuleY = pageHeightMm - marginBottomMm + 3;
    const footerTextY = pageHeightMm - 4.8;

    for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
      if (pageIndex > 0) {
        pdf.addPage('a4', 'p');
      }

      // Fill A4 page with warm paper tone so margins match the rendered canvas seamlessly
      pdf.setFillColor(250, 249, 246);
      pdf.rect(0, 0, pageWidthMm, pageHeightMm, 'F');

      const slice = slices[pageIndex];
      sliceCanvas.height = slice.heightPx;
      sliceCtx.fillStyle = WARM_PAPER_BG;
      sliceCtx.fillRect(0, 0, fullWidthPx, slice.heightPx);
      sliceCtx.drawImage(
        fullCanvas,
        0,
        slice.offsetY,
        fullWidthPx,
        slice.heightPx,
        0,
        0,
        fullWidthPx,
        slice.heightPx,
      );

      const sliceHeightMm = slice.heightPx / pxPerMm;
      const sliceDataUrl = sliceCanvas.toDataURL('image/png');
      pdf.addImage(
        sliceDataUrl,
        'PNG',
        marginSideMm,
        marginTopMm,
        contentWidthMm,
        sliceHeightMm,
        undefined,
        'FAST',
      );

      // Subtle editorial hairline and footer metadata
      pdf.setDrawColor(213, 208, 198);
      pdf.setLineWidth(0.2);
      pdf.line(marginSideMm, footerRuleY, pageWidthMm - marginSideMm, footerRuleY);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(140, 136, 127);
      pdf.text(footerLeftText, marginSideMm, footerTextY);
      pdf.text(`Page ${pageIndex + 1} of ${totalPages}`, pageWidthMm - marginSideMm, footerTextY, {
        align: 'right',
      });
    }

    const rawName = options.fileName.trim() || 'studydesk-reference';
    const normalizedFileName = rawName.toLowerCase().endsWith('.pdf')
      ? rawName
      : `${rawName}.pdf`;
    pdf.save(normalizedFileName);
  } finally {
    offscreenHost.remove();
  }
}
