// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const fs = require('fs');
const path = require('path');
const systemInfoService = require('./systemInfoService');
const securityPolicyService = require('./securityPolicyService');
const { DEFAULT_CONFIG } = require('../config');

class DefectReportService {
  saveCaptions(mediaFilePath, defectData = {}) {
    try {
      const baseName = path.basename(mediaFilePath, path.extname(mediaFilePath));
      const dirName = path.dirname(mediaFilePath);
      const vttContent = defectData.vttContent || '';
      const srtContent = defectData.srtContent || '';

      let vttPath = null;
      let srtPath = null;

      if (vttContent && vttContent.trim().length > 0) {
        vttPath = path.join(dirName, `${baseName}-Captions.vtt`);
        fs.writeFileSync(vttPath, vttContent, 'utf8');
      }
      if (srtContent && srtContent.trim().length > 0) {
        srtPath = path.join(dirName, `${baseName}-Captions.srt`);
        fs.writeFileSync(srtPath, srtContent, 'utf8');
      }

      return {
        success: true,
        vttPath,
        srtPath
      };
    } catch (err) {
      console.error('Failed to save captions files:', err);
      return { success: false, error: err.message };
    }
  }

  generateReport(mediaFilePath, defectData = {}, options = {}) {
    try {
      const baseName = path.basename(mediaFilePath, path.extname(mediaFilePath));
      const dirName = path.dirname(mediaFilePath);

      const shouldIncludeCaptions = options.includeCaptions !== undefined
        ? !!options.includeCaptions
        : (defectData.generateCaptions !== undefined ? !!defectData.generateCaptions : true);

      const shouldIncludeTelemetry = options.includeTelemetry !== undefined
        ? !!options.includeTelemetry
        : (defectData.includeTelemetry !== undefined ? !!defectData.includeTelemetry : true);

      const reportId = defectData.ticketId || `BUG-${Date.now().toString().slice(-6)}`;
      const title = defectData.title || `Issue observed during testing (${baseName})`;
      const severity = defectData.severity || 'Major';
      const steps = defectData.steps || [
        '1. Launch application under test.',
        '2. Navigate to target module.',
        '3. Perform user actions as demonstrated in the attached recording.',
        '4. Observe unexpected defect / behavior.'
      ];
      const expected = defectData.expected || 'Operation completes successfully without errors or unexpected UI state.';
      const actual = defectData.actual || 'Defect occurred as captured in the attached recording/screenshot.';
      const captionsText = defectData.captionsText || '';

      // Check for / ensure Captions files if enabled
      let vttPath = path.join(dirName, `${baseName}-Captions.vtt`);
      let srtPath = path.join(dirName, `${baseName}-Captions.srt`);

      if (shouldIncludeCaptions) {
        if ((!fs.existsSync(vttPath) || !fs.existsSync(srtPath)) && (defectData.vttContent || defectData.srtContent)) {
          this.saveCaptions(mediaFilePath, defectData);
        }
      }

      const hasVtt = shouldIncludeCaptions && fs.existsSync(vttPath);
      const hasSrt = shouldIncludeCaptions && fs.existsSync(srtPath);

      // Collect telemetry if enabled (hostname & username omitted by default for privacy / SI compliance)
      const policy = securityPolicyService.getSecurityPolicy();
      const includeIdentity = Boolean(defectData.includeMachineIdentity) && !policy.isCorporate;
      const telemetry = shouldIncludeTelemetry ? systemInfoService.getSystemTelemetry({ includeIdentity }) : null;
      const recordedAt = (telemetry && telemetry.environment && telemetry.environment.recordedAt) || new Date().toISOString();

      // Markdown Telemetry Section
      let telemetryMd = '';
      if (shouldIncludeTelemetry && telemetry) {
        const identityRow = (telemetry.os.hostname || telemetry.os.username)
          ? `\n| **Host Machine** | \`${telemetry.os.hostname || '-'}\` (User: \`${telemetry.os.username || '-'}\`) |`
          : '';
        telemetryMd = `
---

## 🖥️ System & Test Environment Telemetry
| Property | Value |
| :--- | :--- |
| **Operating System** | ${telemetry.os.name} (${telemetry.os.release}) ${telemetry.os.arch} |
| **Primary Display** | ${telemetry.display.primaryResolution} (Scale: ${Math.round(telemetry.display.scaleFactor * 100)}%) |
| **Monitors Connected** | ${telemetry.display.monitorsCount} |
| **Processor (CPU)** | ${telemetry.hardware.cpuModel} (${telemetry.hardware.cpuCores} cores) |
| **System Memory (RAM)** | ${telemetry.hardware.totalRamGB} (Free: ${telemetry.hardware.freeRamGB}) |${identityRow}
`;
      }

      // Markdown Voiceover Transcript Section
      let transcriptMd = '';
      if (shouldIncludeCaptions && captionsText && captionsText.trim().length > 0) {
        transcriptMd = `
---

## 🎙️ Voiceover Narration Transcript
> ${captionsText}
`;
      }

      const hasMarkdownFormatting = (text) => {
        return /(^\s*(?:[-*+]|\d+[.)]|#{1,3}|>|```)\s*|^\s{2,}\S|```)/m.test(text);
      };

      let formattedStepsMd = '';
      if (defectData.stepsMarkdown && defectData.stepsMarkdown.trim().length > 0) {
        const mdRaw = defectData.stepsMarkdown.trim();
        if (hasMarkdownFormatting(mdRaw)) {
          formattedStepsMd = mdRaw;
        } else {
          formattedStepsMd = mdRaw
            .split(/\r?\n/)
            .map(l => l.replace(/\s+$/, ''))
            .filter(Boolean)
            .map((s, i) => (s.startsWith(`${i + 1}.`) ? s : `${i + 1}. ${s}`))
            .join('\n');
        }
      } else if (Array.isArray(steps)) {
        const joined = steps.join('\n');
        if (hasMarkdownFormatting(joined)) {
          formattedStepsMd = joined;
        } else {
          formattedStepsMd = steps.map((s, i) => (s.startsWith(`${i + 1}.`) ? s : `${i + 1}. ${s}`)).join('\n');
        }
      } else {
        formattedStepsMd = String(steps || '');
      }

      // Generate Markdown Report
      const mdContent = `# [${reportId}] ${title}

**Severity:** \`${severity}\`  
**Captured By:** QACaptureTool — Defect & Screen Studio  
**Lead Developer:** Thiago Carvalho de Mello  
**Date / Timestamp:** \`${recordedAt}\`  

---

## 📋 Steps to Reproduce
${formattedStepsMd}

## 🎯 Expected Result
${expected}

## ❌ Actual Result
${actual}
${transcriptMd}${telemetryMd}
---

## 🎥 Evidence & Artifacts
- **Media File:** \`${path.basename(mediaFilePath)}\`
- **Full Path:** \`${mediaFilePath}\`
${hasVtt ? `- **Captions (WebVTT):** \`${path.basename(vttPath)}\`\n` : ''}${hasSrt ? `- **Captions (SubRip):** \`${path.basename(srtPath)}\`\n` : ''}
*Report generated by QACaptureTool — Created by Thiago Carvalho de Mello*
`;

      const mdFilePath = path.join(dirName, `${baseName}-Report.md`);
      fs.writeFileSync(mdFilePath, mdContent, 'utf8');

      // Generate JSON Report for CI/CD or test management tools
      const jsonReport = {
        reportId,
        title,
        severity,
        steps,
        expectedResult: expected,
        actualResult: actual,
        evidence: {
          file: path.basename(mediaFilePath),
          path: mediaFilePath,
          sizeBytes: fs.existsSync(mediaFilePath) ? fs.statSync(mediaFilePath).size : 0,
          vttFile: hasVtt ? path.basename(vttPath) : null,
          srtFile: hasSrt ? path.basename(srtPath) : null
        },
        narrationTranscript: (shouldIncludeCaptions && captionsText) ? captionsText : null,
        telemetry: shouldIncludeTelemetry ? telemetry : null,
        generatedAt: recordedAt,
        tool: {
          name: policy.isCorporate ? 'QACaptureTool Corporate' : 'QACaptureTool',
          version: DEFAULT_CONFIG.version,
          author: 'Thiago Carvalho de Mello'
        }
      };

      const jsonFilePath = path.join(dirName, `${baseName}-Report.json`);
      fs.writeFileSync(jsonFilePath, JSON.stringify(jsonReport, null, 2), 'utf8');

      return {
        success: true,
        reportId,
        mdFilePath,
        jsonFilePath,
        vttFilePath: hasVtt ? vttPath : null,
        srtFilePath: hasSrt ? srtPath : null
      };
    } catch (err) {
      console.error('Failed to generate defect report:', err);
      return { success: false, error: err.message };
    }
  }
}

module.exports = new DefectReportService();
