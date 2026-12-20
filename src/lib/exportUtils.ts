/**
 * Zero-cost client-side file export utilities (CSV with UTF-8 BOM for Excel/Sheets,
 * JSON backups, and printable plain-text dossiers). Runs 100% in the browser.
 */

import type { Timestamp } from 'firebase/firestore';
import {
  formatCurrency,
  formatDateVi,
  OC_TYPE_LABELS,
  STATUS_LABELS,
  type OCProfile,
} from '../types/showbiz';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = '';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    str = formatDateVi(value as Timestamp);
  } else if (typeof value === 'object') {
    str = JSON.stringify(value);
  } else {
    str = String(value);
  }
  // Neutralize CSV formula injection (=, +, -, @) for Excel safety
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadCsv(
  filename: string,
  headers: { key: string; label: string }[],
  rows: Record<string, unknown>[]
) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(row[h.key])).join(',')
  );
  // Prepend UTF-8 BOM so Vietnamese diacritics render cleanly in Microsoft Excel
  const csv = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  const safeName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  triggerDownload(safeName, csv, 'text/csv;charset=utf-8;');
}

export function downloadJson(filename: string, data: unknown) {
  const json = JSON.stringify(data, null, 2);
  const safeName = filename.endsWith('.json') ? filename : `${filename}.json`;
  triggerDownload(safeName, json, 'application/json;charset=utf-8;');
}

export function downloadTextFile(filename: string, text: string) {
  const safeName = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  triggerDownload(safeName, '\uFEFF' + text, 'text/plain;charset=utf-8;');
}

export function buildTimestampTag(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

export function exportOCProfileAsText(p: OCProfile) {
  const lines: string[] = [
    `HỒ SƠ LÂM THÀNH — ${OC_TYPE_LABELS[p.type].toUpperCase()}`,
    `================================================`,
    `Tên hiển thị: ${p.displayName}`,
    `Trạng thái: ${STATUS_LABELS[p.status]}`,
  ];

  if (p.type === 'artist') {
    if (p.realName) lines.push(`Họ tên thật: ${p.realName}`);
    lines.push(`Nghệ danh chính thức: ${p.stageName || p.displayName}`);
    lines.push(`Giới tính / Tuổi: ${p.gender || '—'} / ${p.age || '—'}`);
    lines.push(`Ngày xuất đạo: ${p.debutDate || 'Chưa cập nhật'}`);
    lines.push(`Công ty chủ quản: ${p.agency || 'Hoạt động tự do'}`);
    if (p.achievements) lines.push(`Thành tích: ${p.achievements}`);
    lines.push('', 'Tóm tắt kịch bản nhân vật:', p.characterSummary || '—');
    if (p.statsSnapshot) {
      lines.push(
        '',
        `BẢNG CHỈ SỐ NGHỆ SĨ (Mã: ${p.statRollCode || '—'})`,
        `Hạng: ${p.statsSnapshot.tier} | Tổng điểm: ${p.statsSnapshot.totalScore}/800`,
        `- Nhan sắc: ${p.statsSnapshot.beauty}`,
        `- Thanh nhạc: ${p.statsSnapshot.vocal}`,
        `- Vũ đạo: ${p.statsSnapshot.dance}`,
        `- Diễn xuất: ${p.statsSnapshot.acting}`,
        `- Thần thái: ${p.statsSnapshot.charisma}`,
        `- Nhân khí khởi điểm: ${p.statsSnapshot.initialPopularity}`,
        `- May mắn: ${p.statsSnapshot.luck}`,
        `- Tài nguyên: ${p.statsSnapshot.resources}`
      );
    }
  } else if (p.type === 'business') {
    lines.push(`Mô hình hoạt động: ${p.businessModel || '—'}`);
    lines.push(`Chủ quản: ${p.ownerName || '—'}`);
    lines.push(`Địa chỉ quận hoạt động: ${p.district || '—'}`);
    lines.push(`Quy mô khởi điểm: ${p.startingScale || '—'}`);
    lines.push('', 'Tầm nhìn, sứ mệnh:', p.visionMission || '—');
  } else {
    lines.push(`Giới tính / Tuổi: ${p.gender || '—'} / ${p.age || '—'}`);
    lines.push(`Nghề nghiệp: ${p.occupation || '—'}`);
    lines.push(`Công ty chủ quản: ${p.agency || 'Tự do'}`);
    lines.push('', 'Tóm tắt kịch bản nhân vật:', p.characterSummary || '—');
  }

  const slug = p.displayName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  downloadTextFile(`ho_so_${slug || p.ocId}_${buildTimestampTag()}.txt`, lines.join('\n'));
}

export function sanitizeCsvAmount(n: number): string {
  return formatCurrency(n);
}
