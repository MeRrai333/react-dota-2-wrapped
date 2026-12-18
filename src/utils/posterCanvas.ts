import type { WrappedReport } from '../types/opendota';
import { formatCompact, formatDurationLong } from './wrappedStats';

const POSTER_W = 1080;
const POSTER_H = 1920;

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  color: string,
  border?: string,
): number {
  ctx.save();
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  const padX = 22;
  const h = 44;
  const w = ctx.measureText(text).width + padX * 2;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h / 2 + 1);
  ctx.restore();
  return w;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function loadLocalImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

async function loadSignatureHeroImage(
  report: WrappedReport,
): Promise<HTMLImageElement | null> {
  const candidates = [
    report.signatureHero?.fullBodyProxyPath,
    report.signatureHero?.imgProxyPath,
  ].filter((src): src is string => Boolean(src));

  for (const src of candidates) {
    try {
      return await loadLocalImage(src);
    } catch {
      // Try next candidate
    }
  }
  return null;
}

async function loadTopItemImages(
  items: WrappedReport['topItems'],
): Promise<Array<HTMLImageElement | null>> {
  return Promise.all(
    items.map(async (item) => {
      if (!item.imgProxyPath) return null;
      try {
        return await loadLocalImage(item.imgProxyPath);
      } catch {
        return null;
      }
    }),
  );
}

export async function renderWrappedPoster(
  canvas: HTMLCanvasElement,
  report: WrappedReport,
): Promise<void> {
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const posterItems = report.topItems.slice(0, 6);
  const [heroImg, itemImages] = await Promise.all([
    loadSignatureHeroImage(report),
    loadTopItemImages(posterItems),
  ]);

  // Base dark gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, POSTER_W, POSTER_H);
  bgGrad.addColorStop(0, '#0b0e1c');
  bgGrad.addColorStop(0.5, '#141129');
  bgGrad.addColorStop(1, '#091619');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // Ambient glows
  const glow1 = ctx.createRadialGradient(220, 260, 20, 220, 260, 520);
  glow1.addColorStop(0, 'rgba(200, 255, 61, 0.24)');
  glow1.addColorStop(1, 'rgba(200, 255, 61, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  const glow2 = ctx.createRadialGradient(840, 740, 20, 840, 740, 560);
  glow2.addColorStop(0, 'rgba(123, 97, 255, 0.3)');
  glow2.addColorStop(1, 'rgba(123, 97, 255, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // Signature hero background artwork (same-origin via Vite /steam-cdn proxy)
  if (heroImg) {
    ctx.save();
    const imgRatio = heroImg.naturalWidth / Math.max(1, heroImg.naturalHeight);
    const isLandscape = imgRatio > 1.15;
    if (isLandscape) {
      const targetH = 740;
      const targetW = targetH * imgRatio;
      const drawX = (POSTER_W - targetW) / 2;
      ctx.globalAlpha = 0.26;
      ctx.drawImage(heroImg, drawX, 180, targetW, targetH);
    } else {
      const targetH = 1120;
      const targetW = targetH * imgRatio;
      const drawX = POSTER_W - targetW + 90;
      ctx.globalAlpha = 0.34;
      ctx.drawImage(heroImg, drawX, 150, targetW, targetH);
    }
    ctx.restore();

    // Scrim so foreground typography stays crisp over hero artwork
    const scrim = ctx.createLinearGradient(0, 120, 0, POSTER_H);
    scrim.addColorStop(0, 'rgba(11, 14, 28, 0.45)');
    scrim.addColorStop(0.45, 'rgba(11, 14, 28, 0.72)');
    scrim.addColorStop(0.85, 'rgba(10, 14, 24, 0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);
  }

  // Outer frame
  roundRectPath(ctx, 38, 38, POSTER_W - 76, POSTER_H - 76, 40);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = 84;
  const contentW = POSTER_W - left * 2;

  // Header brand + bold Year badge
  const yearBadgeText = report.timeframeLabel.toUpperCase();
  ctx.fillStyle = '#c8ff3d';
  ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(`DOTA 2 WRAPPED • ${yearBadgeText}`, left, 118);

  ctx.save();
  ctx.font = '700 30px "Space Grotesk", system-ui, sans-serif';
  const badgePadX = 28;
  const badgeH = 56;
  const badgeW = ctx.measureText(yearBadgeText).width + badgePadX * 2;
  const badgeX = POSTER_W - left - badgeW;
  const badgeY = 80;
  roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = '#c8ff3d';
  ctx.fill();
  ctx.fillStyle = '#0b0d14';
  ctx.textBaseline = 'middle';
  ctx.fillText(yearBadgeText, badgeX + badgePadX, badgeY + badgeH / 2 + 1);
  ctx.restore();

  // Player display name
  ctx.fillStyle = '#f7f8fc';
  ctx.font = '700 74px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(truncateText(ctx, report.player.displayName, contentW), left, 224);

  // Rank + Archetype pills
  const rankW = drawPill(
    ctx,
    left,
    254,
    report.player.rankLabel,
    'rgba(255, 255, 255, 0.12)',
    '#f7f8fc',
    'rgba(255, 255, 255, 0.22)',
  );
  drawPill(
    ctx,
    left + rankW + 14,
    254,
    report.archetype.title,
    'rgba(24, 224, 184, 0.18)',
    '#7dfce1',
    'rgba(24, 224, 184, 0.42)',
  );

  // Signature hero spotlight badge
  if (report.signatureHero) {
    const heroBoxY = 344;
    roundRectPath(ctx, left, heroBoxY, contentW, 136, 24);
    ctx.fillStyle = 'rgba(12, 15, 26, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 200, 69, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffc845';
    ctx.font = '700 19px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('#1 SIGNATURE HERO', left + 28, heroBoxY + 42);

    ctx.fillStyle = '#f7f8fc';
    ctx.font = '700 44px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, report.signatureHero.name, contentW - 320),
      left + 28,
      heroBoxY + 98,
    );

    const heroStat = `${report.signatureHero.games.toLocaleString('en-US')}g • ${report.signatureHero.winrate.toFixed(1)}% WR`;
    ctx.fillStyle = '#ffc845';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    const hw = ctx.measureText(heroStat).width;
    ctx.fillText(heroStat, left + contentW - 28 - hw, heroBoxY + 92);
  }

  // 3 KPI cards
  const kpiY = 516;
  const kpiGap = 20;
  const kpiW = (contentW - kpiGap * 2) / 3;
  const kpiH = 182;

  const kpis = [
    {
      label: 'WINRATE',
      value: `${report.overview.winrate.toFixed(1)}%`,
      sub: `${report.overview.wins.toLocaleString('en-US')}W – ${report.overview.losses.toLocaleString('en-US')}L`,
      accent: '#18e0b8',
    },
    {
      label: 'MATCHES',
      value: report.overview.totalGames.toLocaleString('en-US'),
      sub: `${report.overview.totalHours.toLocaleString('en-US')} hrs logged`,
      accent: '#c8ff3d',
    },
    {
      label: 'TOTAL KILLS',
      value: formatCompact(report.combat.totalKills),
      sub: `${report.combat.avgKda.toFixed(2)} avg KDA`,
      accent: '#ff4d6d',
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = left + idx * (kpiW + kpiGap);
    roundRectPath(ctx, x, kpiY, kpiW, kpiH, 22);
    ctx.fillStyle = 'rgba(14, 17, 28, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(247, 248, 252, 0.58)';
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(kpi.label, x + 24, kpiY + 42);

    ctx.fillStyle = kpi.accent;
    ctx.font = '700 48px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(kpi.value, x + 24, kpiY + 108);

    ctx.fillStyle = 'rgba(247, 248, 252, 0.8)';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(truncateText(ctx, kpi.sub, kpiW - 48), x + 24, kpiY + 150);
  });

  // Top 5 Heroes section
  const rosterY = 748;
  ctx.fillStyle = 'rgba(247, 248, 252, 0.65)';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TOP 5 HERO ROTATION', left, rosterY);

  const topHeroes = report.topHeroes.slice(0, 5);
  const maxGames = Math.max(1, topHeroes[0]?.games ?? 1);

  topHeroes.forEach((hero, idx) => {
    const rowY = rosterY + 26 + idx * 92;
    roundRectPath(ctx, left, rowY, contentW, 76, 18);
    ctx.fillStyle =
      idx === 0 ? 'rgba(200, 255, 61, 0.14)' : 'rgba(14, 17, 28, 0.72)';
    ctx.fill();
    ctx.strokeStyle =
      idx === 0 ? 'rgba(200, 255, 61, 0.42)' : 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#c8ff3d';
    ctx.font = '700 25px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`0${idx + 1}`, left + 24, rowY + 46);

    ctx.fillStyle = '#f7f8fc';
    ctx.font = '700 25px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, hero.name, 330), left + 80, rowY + 46);

    // Proportional bar
    const barX = left + 430;
    const barW = 220;
    const barY = rowY + 33;
    roundRectPath(ctx, barX, barY, barW, 10, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    roundRectPath(
      ctx,
      barX,
      barY,
      Math.max(16, (hero.games / maxGames) * barW),
      10,
      5,
    );
    ctx.fillStyle = idx === 0 ? '#c8ff3d' : '#7b61ff';
    ctx.fill();

    const statText = `${hero.games.toLocaleString('en-US')}g • ${hero.winrate.toFixed(1)}%`;
    ctx.fillStyle = 'rgba(247, 248, 252, 0.9)';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    const statW = ctx.measureText(statText).width;
    ctx.fillText(statText, left + contentW - 24 - statW, rowY + 45);
  });

  // Signature Arsenal (6-slot grid) & Top Chat Wheel / Dewards Panel
  const triviaY = 1236;
  const colW = (contentW - 20) / 2;
  const boxH = 290;

  // Left Box: Signature Arsenal — unified dark-glass card styling with 6-slot item grid (3x2)
  roundRectPath(ctx, left, triviaY, colW, boxH, 24);
  ctx.fillStyle = 'rgba(14, 17, 28, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(247, 248, 252, 0.58)';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SIGNATURE ARSENAL', left + 26, triviaY + 46);

  if (posterItems.length > 0) {
    const gridLeft = left + 26;
    const gridTop = triviaY + 68;
    const gridW = colW - 52;
    const gridH = boxH - 92;
    const slotGap = 12;
    const slotW = (gridW - slotGap * 2) / 3;
    const slotH = (gridH - slotGap) / 2;

    for (let idx = 0; idx < 6; idx++) {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const sx = gridLeft + col * (slotW + slotGap);
      const sy = gridTop + row * (slotH + slotGap);
      const item = posterItems[idx];
      const itemImg = itemImages[idx];

      roundRectPath(ctx, sx, sy, slotW, slotH, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = item
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      if (item) {
        if (itemImg) {
          ctx.save();
          roundRectPath(ctx, sx + 2, sy + 2, slotW - 4, slotH - 4, 10);
          ctx.clip();
          ctx.drawImage(itemImg, sx + 2, sy + 2, slotW - 4, slotH - 4);
          ctx.restore();
        } else {
          ctx.fillStyle = '#f7f8fc';
          ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText(truncateText(ctx, item.name, slotW - 16), sx + 8, sy + slotH / 2 + 4);
        }
      }
    }
  } else {
    ctx.fillStyle = 'rgba(247, 248, 252, 0.72)';
    ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('No core item data', left + 26, triviaY + 114);
  }

  // Right Box: Playstyle Highlights (Queue, Patch, Server/Versatility)
  const rightX = left + colW + 20;
  roundRectPath(ctx, rightX, triviaY, colW, boxH, 24);
  ctx.fillStyle = 'rgba(14, 17, 28, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(247, 248, 252, 0.58)';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('PLAYSTYLE HIGHLIGHTS', rightX + 26, triviaY + 46);

  const posterHighlights = [
    {
      tag: 'MODE',
      text: report.trivia.queuePrimary
        ? `${report.trivia.queuePrimary.label} • ${report.trivia.queuePrimary.sharePct.toFixed(0)}% (${report.trivia.queuePrimary.winrate.toFixed(0)}% WR)`
        : 'Mode: N/A',
    },
    {
      tag: 'POOL',
      text: `${report.trivia.uniqueHeroes} Heroes • ${report.trivia.topAttribute ? `${report.trivia.topAttribute.label} Main` : 'All Attrs'}`,
    },
    {
      tag: 'HOST',
      text: report.trivia.homeRegion
        ? `${report.trivia.homeRegion.name} • ${report.trivia.bestPatch ? report.trivia.bestPatch.name : `${report.trivia.homeRegion.sharePct.toFixed(0)}%`}`
        : report.trivia.bestPatch
          ? `${report.trivia.bestPatch.name} • ${report.trivia.bestPatch.winrate.toFixed(1)}% WR`
          : report.trivia.schedule.personaLabel,
    },
  ];

  posterHighlights.forEach((item, idx) => {
    const y = triviaY + 106 + idx * 58;
    ctx.fillStyle = '#c8ff3d';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(item.tag, rightX + 26, y);

    ctx.fillStyle = '#f7f8fc';
    ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, item.text, colW - 118),
      rightX + 94,
      y,
    );
  });

  // Full-width Record Breakers section — unified dark-glass card styling
  const stripY = 1554;
  const stripH = 216;
  roundRectPath(ctx, left, stripY, contentW, stripH, 24);
  ctx.fillStyle = 'rgba(14, 17, 28, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(247, 248, 252, 0.58)';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('RECORD BREAKERS', left + 26, stripY + 42);

  // Win & Lose streak summary right-aligned on header line
  const loseStreakStr = `${report.records.maxLoseStreak}L Streak`;
  const winStreakStr = `${report.records.maxWinStreak}W Streak`;
  ctx.font = '700 19px "JetBrains Mono", monospace';
  const loseW = ctx.measureText(loseStreakStr).width;
  const sepStr = ' • ';
  const sepW = ctx.measureText(sepStr).width;
  const winW = ctx.measureText(winStreakStr).width;

  ctx.fillStyle = '#ff4d6d';
  ctx.fillText(loseStreakStr, left + contentW - 26 - loseW, stripY + 42);
  ctx.fillStyle = 'rgba(247, 248, 252, 0.45)';
  ctx.fillText(sepStr, left + contentW - 26 - loseW - sepW, stripY + 42);
  ctx.fillStyle = '#18e0b8';
  ctx.fillText(winStreakStr, left + contentW - 26 - loseW - sepW - winW, stripY + 42);

  // 3-column record cards inside Record Breakers
  const recColGap = 18;
  const recInnerW = contentW - 52;
  const recColW = (recInnerW - recColGap * 2) / 3;
  const recColY = stripY + 68;
  const recColH = 124;

  const recordCols = [
    {
      label: 'MOST KILLS',
      value: report.records.mostKillsMatch
        ? `${report.records.mostKillsMatch.kills} kills`
        : 'N/A',
      sub: report.records.mostKillsMatch
        ? `${report.records.mostKillsMatch.heroName} (${report.records.mostKillsMatch.kills}/${report.records.mostKillsMatch.deaths}/${report.records.mostKillsMatch.assists})`
        : 'No match record',
      accent: '#c8ff3d',
    },
    {
      label: 'MOST DEATHS',
      value: report.records.mostDeathsMatch
        ? `${report.records.mostDeathsMatch.deaths} deaths`
        : 'N/A',
      sub: report.records.mostDeathsMatch
        ? `${report.records.mostDeathsMatch.heroName} (${report.records.mostDeathsMatch.kills}/${report.records.mostDeathsMatch.deaths}/${report.records.mostDeathsMatch.assists})`
        : 'No match record',
      accent: '#ff4d6d',
    },
    {
      label: 'LONGEST MATCH',
      value: report.records.longestMatch
        ? formatDurationLong(report.records.longestMatch.durationSec)
        : 'N/A',
      sub: report.records.longestMatch
        ? `${report.records.longestMatch.heroName} • ${report.records.longestMatch.isWin ? 'WIN' : 'LOSS'}`
        : 'No match record',
      accent: '#ffc845',
    },
  ];

  recordCols.forEach((col, i) => {
    const cx = left + 26 + i * (recColW + recColGap);
    roundRectPath(ctx, cx, recColY, recColW, recColH, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(247, 248, 252, 0.56)';
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(col.label, cx + 16, recColY + 28);

    ctx.fillStyle = col.accent;
    ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, col.value, recColW - 32), cx + 16, recColY + 70);

    ctx.fillStyle = 'rgba(247, 248, 252, 0.8)';
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, col.sub, recColW - 32), cx + 16, recColY + 102);
  });

  // Footer
  ctx.fillStyle = 'rgba(247, 248, 252, 0.54)';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(`${report.timeframeLabel} • OpenDota ID ${report.accountId}`, left, 1836);

  const creditPrefix = 'Made by ';
  const creditAuthor = 'MeRrai';
  const creditSuffix = ' • OpenDota API';
  const wPrefix = ctx.measureText(creditPrefix).width;
  const wAuthor = ctx.measureText(creditAuthor).width;
  const wSuffix = ctx.measureText(creditSuffix).width;
  const creditX = POSTER_W - left - (wPrefix + wAuthor + wSuffix);

  ctx.fillStyle = 'rgba(247, 248, 252, 0.54)';
  ctx.fillText(creditPrefix, creditX, 1836);
  ctx.fillStyle = '#c8ff3d';
  ctx.fillText(creditAuthor, creditX + wPrefix, 1836);
  ctx.fillStyle = 'rgba(247, 248, 252, 0.54)';
  ctx.fillText(creditSuffix, creditX + wPrefix + wAuthor, 1836);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Unable to generate PNG image from canvas.'));
      },
      'image/png',
    );
  });
}

export async function downloadPosterPng(
  canvas: HTMLCanvasElement,
  report: WrappedReport,
): Promise<void> {
  const blob = await canvasToBlob(canvas);
  const url = URL.createObjectURL(blob);
  const slug =
    report.player.displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || String(report.accountId);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `dota2-wrapped-${slug}-${report.timeframe}-9x16.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function copyPosterImage(
  canvas: HTMLCanvasElement,
): Promise<boolean> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return false;
  }
  const blob = await canvasToBlob(canvas);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}
