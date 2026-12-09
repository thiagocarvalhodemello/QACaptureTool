// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

const os = require('os');
const { screen } = require('electron');
const securityPolicyService = require('./securityPolicyService');

class SystemInfoService {
  getSystemTelemetry(options = {}) {
    const policy = securityPolicyService.getSecurityPolicy();
    const allowIdentity = Boolean(options && options.includeIdentity) && !policy.isCorporate;
    let primaryDisplay = { size: { width: 1920, height: 1080 }, scaleFactor: 1 };
    let allDisplays = [primaryDisplay];
    try {
      if (screen && typeof screen.getPrimaryDisplay === 'function') {
        primaryDisplay = screen.getPrimaryDisplay();
        allDisplays = screen.getAllDisplays() || [primaryDisplay];
      }
    } catch (_) {}

    const cpus = os.cpus();
    const cpuModel = cpus && cpus.length > 0 ? cpus[0].model : 'Unknown Processor';
    const cpuCores = cpus ? cpus.length : 1;

    const totalRamBytes = os.totalmem();
    const freeRamBytes = os.freemem();
    const totalRamGB = (totalRamBytes / (1024 ** 3)).toFixed(2);
    const freeRamGB = (freeRamBytes / (1024 ** 3)).toFixed(2);

    let osName = os.type();
    if (osName === 'Windows_NT') {
      const release = os.release();
      const major = parseInt(release.split('.')[0], 10);
      const build = parseInt(release.split('.')[2], 10);
      if (major >= 10) {
        osName = build >= 22000 ? 'Windows 11' : 'Windows 10';
      }
    }

    const osInfo = {
      name: osName,
      platform: os.platform(),
      release: os.release(),
      arch: os.arch()
    };
    if (allowIdentity) {
      osInfo.hostname = os.hostname();
      osInfo.username = os.userInfo().username;
    }

    return {
      os: osInfo,
      hardware: {
        cpuModel,
        cpuCores,
        totalRamGB: `${totalRamGB} GB`,
        freeRamGB: `${freeRamGB} GB`,
        usedRamPercent: Math.round(((totalRamBytes - freeRamBytes) / totalRamBytes) * 100)
      },
      display: {
        primaryResolution: `${primaryDisplay.size.width}x${primaryDisplay.size.height}`,
        scaleFactor: primaryDisplay.scaleFactor || 1,
        monitorsCount: allDisplays.length,
        displays: allDisplays.map((d, index) => ({
          id: d.id,
          name: `Display ${index + 1}`,
          bounds: d.bounds,
          scaleFactor: d.scaleFactor
        }))
      },
      environment: {
        nodeVersion: process.versions.node,
        electronVersion: process.versions.electron,
        chromeVersion: process.versions.chrome,
        recordedAt: new Date().toISOString()
      }
    };
  }
}

module.exports = new SystemInfoService();
