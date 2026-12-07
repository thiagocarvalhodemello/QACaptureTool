// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

class BugReportGenerator {
  static getFormData() {
    const rawTitle = document.getElementById('defectTitle')?.value.trim() || '';
    const ticketId = document.getElementById('defectTicketId')?.value.trim() || `BUG-${Date.now().toString().slice(-6)}`;
    const severity = document.getElementById('defectSeverity')?.value || 'Major';
    
    const rawSteps = document.getElementById('defectSteps')?.value || '';
    const trimmedMarkdown = rawSteps.trim();
    const steps = trimmedMarkdown.length > 0
      ? rawSteps.split(/\r?\n/).map(s => s.replace(/\s+$/, '')).filter(s => s.length > 0)
      : [
          '1. Launch target test application.',
          '2. Reproduce defect sequence shown in recorded video.',
          '3. Inspect failure symptoms.'
        ];

    const expected = document.getElementById('defectExpected')?.value.trim() || 'Expected operation completes without error.';
    const actual = document.getElementById('defectActual')?.value.trim() || 'Anomalous behavior occurred as captured.';

    return {
      ticketId,
      title: rawTitle,
      severity,
      steps,
      stepsMarkdown: trimmedMarkdown,
      expected,
      actual
    };
  }

  static renderTelemetryGrid(containerId, telemetry) {
    const container = document.getElementById(containerId);
    if (!container || !telemetry) return;

    const items = [
      { label: 'OS Version', val: `${telemetry.os.name} (${telemetry.os.arch})` },
      { label: 'Primary Display', val: telemetry.display.primaryResolution },
      { label: 'Display Scaling', val: `${Math.round(telemetry.display.scaleFactor * 100)}%` },
      { label: 'CPU Processor', val: `${telemetry.hardware.cpuModel} (${telemetry.hardware.cpuCores}C)` },
      { label: 'Total RAM', val: telemetry.hardware.totalRamGB },
      { label: 'Free RAM', val: telemetry.hardware.freeRamGB },
      { label: 'Monitors', val: `${telemetry.display.monitorsCount} Display(s)` },
      { label: 'Host Machine', val: telemetry.os.hostname },
      { label: 'Electron Core', val: `v${telemetry.environment.electronVersion}` }
    ];

    container.innerHTML = items.map(item => `
      <div class="telemetry-chip">
        <span class="chip-label">${item.label}</span>
        <span class="chip-val">${item.val}</span>
      </div>
    `).join('');
  }
}

window.BugReportGenerator = BugReportGenerator;
